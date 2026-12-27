import {
  aws_certificatemanager as acm,
  aws_dynamodb as dynamodb,
  aws_iam as iam,
  aws_lambda as lambda,
  aws_lambda_nodejs as nodejs,
  aws_route53 as route53,
  aws_route53_targets as targets,
  aws_s3 as s3,
  aws_apigatewayv2 as apigateway,
  aws_apigatewayv2_integrations as integrations,
  aws_apigatewayv2_authorizers as authorizers,
  CfnOutput,
  Duration,
  Fn,
  RemovalPolicy,
  Stack,
  StackProps
} from "aws-cdk-lib";
import { Construct } from "constructs";
import * as path from "path";
import { API_ZONE_NAME } from "./config";
import { PSAuth } from "./constructs/ps-auth";
import { Effect, PolicyStatement } from "aws-cdk-lib/aws-iam";

export interface PSBackendStackProps extends StackProps {
  domain: String,
}

export class PSBackendStack extends Stack {
  constructor(scope: Construct, id: string, props: PSBackendStackProps) {
    super(scope, id, props);

    // Website hosted at evanheaton.com
    const apiHostedZone = route53.HostedZone.fromHostedZoneAttributes(this, 'hostedZone', {
      hostedZoneId: 'Z00027603FLKG9A9ZISEJ',
      zoneName: API_ZONE_NAME,
    });

    // DynamoDB Storage
    // Users, Posts, Albums tables
    // Both stages use `${domain}-` prefixed table names. Phase 4 flipped Dev off the legacy
    // unprefixed names (PSPosts/PSGameData); that rename is a CFN replacement, so CDK creates
    // fresh Dev-PSPosts/Dev-PSGameData and the old tables are orphaned (RETAIN, from Phase 0)
    // as rollback copies. Dev's new tables start empty (posts/recipes live in Prod-PSPosts).
    const postsTableName = `${props.domain}-PSPosts`;
    const gameDataTableName = `${props.domain}-PSGameData`;
    const postsTable = new dynamodb.Table(this, 'posts-table', {
      tableName: postsTableName,
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      partitionKey: { name: 'postId', type: dynamodb.AttributeType.STRING },
      pointInTimeRecovery: true,
      // RETAIN so the Phase 4 rename (a CFN replacement) orphans the legacy
      // table as a rollback copy rather than deleting it. See staging-cleanup plan item 1.
      removalPolicy: RemovalPolicy.RETAIN,
    });
    postsTable.addGlobalSecondaryIndex({
      indexName: 'postTypeTimeSorted',
      partitionKey: { name: 'postType', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'createdDate', type: dynamodb.AttributeType.NUMBER },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    const gameDataTable = new dynamodb.Table(this, 'game-data-table', {
      tableName: gameDataTableName,
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      partitionKey: { name: 'entityId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'resourceId', type: dynamodb.AttributeType.STRING },
      pointInTimeRecovery: true,
      // RETAIN so the Phase 4 rename (a CFN replacement) orphans the legacy
      // table as a rollback copy rather than deleting it. See staging-cleanup plan item 1.
      removalPolicy: RemovalPolicy.RETAIN,
    });
    gameDataTable.addGlobalSecondaryIndex({
      indexName: 'resourceTypeIndex',
      partitionKey: { name: 'resourceType', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'resourceId', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });
    gameDataTable.addGlobalSecondaryIndex({
      indexName: 'pointsIndex',
      partitionKey: { name: 'resourceId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'points', type: dynamodb.AttributeType.NUMBER },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    const imageMetadataTable = new dynamodb.Table(this, 'image-metadata-table', {
      tableName: `${props.domain}-EHImageMetadata`,
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      partitionKey: { name: 'imageId', type: dynamodb.AttributeType.STRING },
      pointInTimeRecovery: true,
      // the upload handlers have always written a ttl, but it was never enabled, so abandoned
      // pre-upload records never expired. Claiming an image deletes the attribute, so only
      // records for uploads that were never submitted are ever reaped.
      timeToLiveAttribute: 'ttl',
    });
    // TODO: GSIs for image metadata

    // S3 Storage
    const staticDataBucket = new s3.Bucket(this, 'eh-website-static-data', {
      bucketName: `${props.domain.toLowerCase()}-eh-website-static-data`,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ACLS,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      // Prod holds the only copy of guest photos, so retain it there; Dev is disposable.
      removalPolicy: props.domain === "Prod" ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
    });
    staticDataBucket.addCorsRule({
      allowedMethods: [
        s3.HttpMethods.GET,
        s3.HttpMethods.HEAD,
        s3.HttpMethods.PUT,
      ],
      allowedOrigins: [ "*" ], // TODO: better cors
      allowedHeaders: [ "*" ],
      exposedHeaders: [],
    });
    staticDataBucket.addToResourcePolicy(new iam.PolicyStatement({
      sid: "AllowPublicAccessForImagesPath",
      effect: iam.Effect.ALLOW,
      principals: [ new iam.AnyPrincipal() ],
      actions: [ 's3:GetObject' ],
      resources: [ `${staticDataBucket.bucketArn}/images/*` ]
    }));
    // muk hunt photos are readable straight from the bucket, the same way blog post images are,
    // so they can be rendered in the game and later embedded in the photo album post.
    staticDataBucket.addToResourcePolicy(new iam.PolicyStatement({
      sid: "AllowPublicAccessForMukHuntPath",
      effect: iam.Effect.ALLOW,
      principals: [ new iam.AnyPrincipal() ],
      actions: [ 's3:GetObject' ],
      resources: [ `${staticDataBucket.bucketArn}/muk-hunt/*` ]
    }));

    // AuthN
    // a cognito userpool for vending JWTs, and associated IAM roles
    // Staging-cleanup Phase 1 step 4: import the shared pool id from PSAuthStack's export
    // instead of the literal. Resolves to the same physical pool (us-east-1_TLQmyLdLo), so
    // it's a clean update, and it makes DevStage symmetric with how ProdStage imports it.
    const auth = new PSAuth(this, 'ps-auth', { userPoolId: Fn.importValue('userPoolId'), stage: props.domain });

    // Lambda functions
    const getPostsLambda = new nodejs.NodejsFunction(this, 'get-posts-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/posts.ts"),
      handler: 'getAll',
      environment: { postsTableName: postsTable.tableName },
    });
    postsTable.grantReadData(getPostsLambda);
    const getPostLambda = new nodejs.NodejsFunction(this, 'get-post-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/posts.ts"),
      handler: 'get',
      environment: { postsTableName: postsTable.tableName },
    });
    postsTable.grantReadData(getPostLambda);

    const createPostLambda = new nodejs.NodejsFunction(this, 'put-post-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/posts.ts"),
      handler: 'put',
      environment: { postsTableName: postsTable.tableName },
    });
    postsTable.grantReadWriteData(createPostLambda);

    const editPostLambda = new nodejs.NodejsFunction(this, 'edit-post-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/posts.ts"),
      handler: 'edit',
      environment: { postsTableName: postsTable.tableName },
    });
    postsTable.grantReadWriteData(editPostLambda);

    // survivor functions
    const getCastLambda = new nodejs.NodejsFunction(this, 'get-cast-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/survivor.ts"),
      handler: 'getCast',
      environment: { gameDataTableName: gameDataTable.tableName },
    });
    gameDataTable.grantReadData(getCastLambda);
    const setCastLambda = new nodejs.NodejsFunction(this, 'set-cast-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/survivor.ts"),
      handler: 'setCast',
      environment: { gameDataTableName: gameDataTable.tableName },
    });
    gameDataTable.grantReadWriteData(setCastLambda);

    const getPredictionsLambda = new nodejs.NodejsFunction(this, 'get-predictions-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/survivor.ts"),
      handler: 'getPredictions',
      environment: { gameDataTableName: gameDataTable.tableName },
    });
    gameDataTable.grantReadData(getPredictionsLambda);
    const setPredictionLambda = new nodejs.NodejsFunction(this, 'set-prediction-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/survivor.ts"),
      handler: 'setPrediction',
      environment: { gameDataTableName: gameDataTable.tableName },
    });
    gameDataTable.grantReadWriteData(setPredictionLambda);
    const deletePredictionLambda = new nodejs.NodejsFunction(this, 'del-prediction-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/survivor.ts"),
      handler: 'deletePrediction',
      environment: { gameDataTableName: gameDataTable.tableName },
    });
    gameDataTable.grantReadWriteData(deletePredictionLambda);
    const getUserPredictionsLambda = new nodejs.NodejsFunction(this, 'get-user-predictions-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/survivor.ts"),
      handler: 'getUserPredictions',
      environment: { gameDataTableName: gameDataTable.tableName },
    });
    gameDataTable.grantReadData(getUserPredictionsLambda);
    const getUserPredictionLambda = new nodejs.NodejsFunction(this, 'get-user-prediction-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/survivor.ts"),
      handler: 'getUserPrediction',
      environment: { gameDataTableName: gameDataTable.tableName },
    });
    gameDataTable.grantReadData(getUserPredictionLambda);
    const setUserPredictionLambda = new nodejs.NodejsFunction(this, 'set-user-prediction-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/survivor.ts"),
      handler: 'setUserPrediction',
      environment: { gameDataTableName: gameDataTable.tableName },
    });
    gameDataTable.grantReadWriteData(setUserPredictionLambda);
    const completePredictionLambda = new nodejs.NodejsFunction(this, 'complete-prediction-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/survivor.ts"),
      handler: 'completePrediction',
      timeout: Duration.seconds(10), // it can take a while to loop through all the players.
      environment: { gameDataTableName: gameDataTable.tableName },
    });
    gameDataTable.grantReadWriteData(completePredictionLambda);
    const getLeaderboardLambda = new nodejs.NodejsFunction(this, 'get-leaderboard-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/survivor.ts"),
      handler: 'getLeaderboard',
      environment: { gameDataTableName: gameDataTable.tableName },
    });
    gameDataTable.grantReadData(getLeaderboardLambda);
    const getUserInventoryLambda = new nodejs.NodejsFunction(this, 'get-user-inventory-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/survivor.ts"),
      handler: 'getUserInventory',
      environment: { gameDataTableName: gameDataTable.tableName },
    });
    gameDataTable.grantReadData(getUserInventoryLambda);
    const getAllUserInventoriesLambda = new nodejs.NodejsFunction(this, 'get-all-user-inventories-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/survivor.ts"),
      handler: 'getAllInventories',
      environment: { gameDataTableName: gameDataTable.tableName },
    });
    gameDataTable.grantReadData(getAllUserInventoriesLambda);
    const putItemLambda = new nodejs.NodejsFunction(this, 'put-item-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/survivor.ts"),
      handler: 'putItem',
      environment: { gameDataTableName: gameDataTable.tableName },
    });
    gameDataTable.grantReadWriteData(putItemLambda);
    const sendPredictionRemindersLambda = new nodejs.NodejsFunction(this, 'send-prediction-reminders-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/survivor.ts"),
      handler: 'sendPredictionReminders',
      environment: {
        gameDataTableName: gameDataTable.tableName,
        userPoolId: auth.userPool.userPoolId,
      },
    });
    gameDataTable.grantReadData(sendPredictionRemindersLambda);
    auth.userPool.grant(sendPredictionRemindersLambda, "cognito-idp:AdminGetUser");
    sendPredictionRemindersLambda.role?.addToPrincipalPolicy(new PolicyStatement({
      actions: ["ses:SendEmail"],
      resources: ["*"],
      effect: Effect.ALLOW,
    }));

    // BattleTD functions
    const getBattleTDHighScoresLambda = new nodejs.NodejsFunction(this, 'get-battletd-high-scores-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/battletd.ts"),
      handler: 'getHighScores',
      environment: { gameDataTableName: gameDataTable.tableName },
    });
    gameDataTable.grantReadData(getBattleTDHighScoresLambda);
    const submitBattleTDScoreLambda = new nodejs.NodejsFunction(this, 'submit-battletd-score-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/battletd.ts"),
      handler: 'submitScore',
      environment: { gameDataTableName: gameDataTable.tableName },
    });
    gameDataTable.grantReadWriteData(submitBattleTDScoreLambda);
    const getBattleTDSavesLambda = new nodejs.NodejsFunction(this, 'get-battletd-saves-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/battletd.ts"),
      handler: 'getSavedGames',
      environment: { gameDataTableName: gameDataTable.tableName },
    });
    gameDataTable.grantReadData(getBattleTDSavesLambda);
    const saveBattleTDGameLambda = new nodejs.NodejsFunction(this, 'save-battletd-game-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/battletd.ts"),
      handler: 'saveGame',
      environment: { gameDataTableName: gameDataTable.tableName },
    });
    gameDataTable.grantReadWriteData(saveBattleTDGameLambda);
    const deleteBattleTDSaveLambda = new nodejs.NodejsFunction(this, 'delete-battletd-save-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/battletd.ts"),
      handler: 'deleteSavedGame',
      environment: { gameDataTableName: gameDataTable.tableName },
    });
    gameDataTable.grantReadWriteData(deleteBattleTDSaveLambda);

    // images functions
    const getImageUploadUrl = new nodejs.NodejsFunction(this, 'get-image-upload-url-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/images.ts"),
      handler: 'getUploadUrl',
      environment: {
        imageDataBucketName: staticDataBucket.bucketName,
        imageMetadataTableName: imageMetadataTable.tableName,
      }
    });
    imageMetadataTable.grantReadWriteData(getImageUploadUrl);
    staticDataBucket.grantReadWrite(getImageUploadUrl);
    const putImageMetadata = new nodejs.NodejsFunction(this, 'put-image-metadata-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/images.ts"),
      handler: 'putImageMetadata',
      environment: {
        imageDataBucketName: staticDataBucket.bucketName,
        imageMetadataTableName: imageMetadataTable.tableName,
      }
    });
    imageMetadataTable.grantReadWriteData(putImageMetadata);
    const getAllImagesMetadata = new nodejs.NodejsFunction(this, 'get-all-images-metadata-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/images.ts"),
      handler: 'getAllImages',
      environment: {
        imageDataBucketName: staticDataBucket.bucketName,
        imageMetadataTableName: imageMetadataTable.tableName,
      }
    });
    imageMetadataTable.grantReadWriteData(getAllImagesMetadata);

    // muk hunt functions
    const getMukHuntLambda = new nodejs.NodejsFunction(this, 'get-muk-hunt-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/mukhunt.ts"),
      handler: 'getHunt',
      environment: {
        gameDataTableName: gameDataTable.tableName,
      }
    });
    gameDataTable.grantReadData(getMukHuntLambda);
    const putMukHuntClueLambda = new nodejs.NodejsFunction(this, 'put-muk-hunt-clue-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/mukhunt.ts"),
      handler: 'putClue',
      environment: {
        gameDataTableName: gameDataTable.tableName,
      }
    });
    gameDataTable.grantReadWriteData(putMukHuntClueLambda);
    const deleteMukHuntClueLambda = new nodejs.NodejsFunction(this, 'delete-muk-hunt-clue-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/mukhunt.ts"),
      handler: 'deleteClue',
      environment: {
        gameDataTableName: gameDataTable.tableName,
      }
    });
    gameDataTable.grantReadWriteData(deleteMukHuntClueLambda);
    const getMukHuntUploadUrlLambda = new nodejs.NodejsFunction(this, 'get-muk-hunt-upload-url-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/mukhunt.ts"),
      handler: 'getUploadUrl',
      environment: {
        gameDataTableName: gameDataTable.tableName,
        imageMetadataTableName: imageMetadataTable.tableName,
        staticDataBucketName: staticDataBucket.bucketName,
      }
    });
    gameDataTable.grantReadData(getMukHuntUploadUrlLambda);
    imageMetadataTable.grantReadWriteData(getMukHuntUploadUrlLambda);
    staticDataBucket.grantReadWrite(getMukHuntUploadUrlLambda);
    const submitMukHuntPhotoLambda = new nodejs.NodejsFunction(this, 'submit-muk-hunt-photo-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/mukhunt.ts"),
      handler: 'submitPhoto',
      environment: {
        gameDataTableName: gameDataTable.tableName,
        imageMetadataTableName: imageMetadataTable.tableName,
        staticDataBucketName: staticDataBucket.bucketName,
      }
    });
    gameDataTable.grantReadWriteData(submitMukHuntPhotoLambda);
    imageMetadataTable.grantReadWriteData(submitMukHuntPhotoLambda);
    const revealMukHuntHintLambda = new nodejs.NodejsFunction(this, 'reveal-muk-hunt-hint-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/mukhunt.ts"),
      handler: 'revealHint',
      environment: {
        gameDataTableName: gameDataTable.tableName,
      }
    });
    gameDataTable.grantReadWriteData(revealMukHuntHintLambda);
    const deleteMukHuntSubmissionLambda = new nodejs.NodejsFunction(this, 'delete-muk-hunt-submission-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/mukhunt.ts"),
      handler: 'deleteSubmission',
      environment: {
        gameDataTableName: gameDataTable.tableName,
        imageMetadataTableName: imageMetadataTable.tableName,
        staticDataBucketName: staticDataBucket.bucketName,
      }
    });
    gameDataTable.grantReadWriteData(deleteMukHuntSubmissionLambda);
    imageMetadataTable.grantReadWriteData(deleteMukHuntSubmissionLambda);
    // needs delete on the bucket, so removing a submission removes the photo itself
    staticDataBucket.grantReadWrite(deleteMukHuntSubmissionLambda);
    staticDataBucket.grantDelete(deleteMukHuntSubmissionLambda);
    const getMyMukHuntSubmissionsLambda = new nodejs.NodejsFunction(this, 'get-my-muk-hunt-submissions-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/mukhunt.ts"),
      handler: 'getMySubmissions',
      environment: {
        gameDataTableName: gameDataTable.tableName,
      }
    });
    gameDataTable.grantReadData(getMyMukHuntSubmissionsLambda);
    const getAllMukHuntSubmissionsLambda = new nodejs.NodejsFunction(this, 'get-all-muk-hunt-submissions-func', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      entry: path.join(__dirname, "./lambda/mukhunt.ts"),
      handler: 'getAllSubmissions',
      environment: {
        gameDataTableName: gameDataTable.tableName,
      }
    });
    gameDataTable.grantReadData(getAllMukHuntSubmissionsLambda);

    // api domain validations and certificate
    const apiUrl = `${props.domain.toLowerCase()}.${apiHostedZone.zoneName}`
    const hostedZone = new route53.HostedZone(this, 'hosted-zone', {
      zoneName: apiUrl,
    });
    const delegation = new route53.ZoneDelegationRecord(this, 'delegation', {
      zone: apiHostedZone,
      recordName: apiUrl,
      nameServers: hostedZone.hostedZoneNameServers!,
    });
    const certificate = new acm.Certificate(this, 'certificate', {
      domainName: apiUrl,
      subjectAlternativeNames: [`*.${apiUrl}`], // also reserve all subdomains
      validation: acm.CertificateValidation.fromDns(hostedZone),
    });
    const domainName = new apigateway.DomainName(this, 'api-domain', {
      domainName: apiUrl,
      certificate: certificate,
    });
    const aliasRecord = new route53.ARecord(this, 'api-alias', {
      zone: hostedZone,
      target: route53.RecordTarget.fromAlias(new targets.ApiGatewayv2DomainProperties(domainName.regionalDomainName,domainName.regionalHostedZoneId))
    });

    // APIG HTTP API
    // for setting up API routes to Lambdas
    const httpApi = new apigateway.HttpApi(this, 'ps-posts-api', {
      description: 'photographer-website API routes',
      apiName: `ps-posts-api-${props.domain}`,
      corsPreflight: {
        allowHeaders: [
          'Content-Type',
          'X-Amz-Date',
          'Authorization',
          'X-Api-Key',
        ],
        allowMethods: [
          apigateway.CorsHttpMethod.OPTIONS,
          apigateway.CorsHttpMethod.GET,
          apigateway.CorsHttpMethod.POST,
        ],
        allowOrigins: ['*'],
      },
      defaultDomainMapping: {
        domainName: domainName,
      }
    });

    const authorizer = new authorizers.HttpUserPoolAuthorizer('userpool-authorizer', auth.userPool, {
      userPoolClients: [auth.client],
      identitySource: ['$request.header.Authorization'],
    })

    httpApi.addRoutes({
      path: '/posts',
      methods: [apigateway.HttpMethod.GET],
      integration: new integrations.HttpLambdaIntegration('get-posts-integration', getPostsLambda),
    });
    httpApi.addRoutes({
      path: '/posts/{postId}',
      methods: [apigateway.HttpMethod.GET],
      integration: new integrations.HttpLambdaIntegration('get-post-integration', getPostLambda),
    });
    httpApi.addRoutes({
      path: '/posts/new',
      methods: [apigateway.HttpMethod.POST],
      integration: new integrations.HttpLambdaIntegration('create-post-integration', createPostLambda),
      authorizer: authorizer,
    });
    httpApi.addRoutes({
      path: '/posts/{postId}',
      methods: [apigateway.HttpMethod.POST],
      integration: new integrations.HttpLambdaIntegration('edit-post-integration', editPostLambda),
      authorizer: authorizer,
    });

    httpApi.addRoutes({
      path: '/games/survivor/cast',
      methods: [apigateway.HttpMethod.GET],
      integration: new integrations.HttpLambdaIntegration('get-cast-integration', getCastLambda),
      authorizer: authorizer,
    })
    httpApi.addRoutes({
      path: '/games/survivor/cast',
      methods: [apigateway.HttpMethod.POST],
      integration: new integrations.HttpLambdaIntegration('set-cast-integration', setCastLambda),
      authorizer: authorizer,
    })

    httpApi.addRoutes({
      path: '/games/survivor/predictions',
      methods: [apigateway.HttpMethod.GET],
      integration: new integrations.HttpLambdaIntegration('get-predictions-integration', getPredictionsLambda),
      authorizer: authorizer,
    })
    httpApi.addRoutes({
      path: '/games/survivor/predictions',
      methods: [apigateway.HttpMethod.POST],
      integration: new integrations.HttpLambdaIntegration('set-prediction-integration', setPredictionLambda),
      authorizer: authorizer,
    })
    httpApi.addRoutes({
      path: '/games/survivor/predictions/delete',
      methods: [apigateway.HttpMethod.POST],
      integration: new integrations.HttpLambdaIntegration('delete-prediction-integration', deletePredictionLambda),
      authorizer: authorizer,
    })
    httpApi.addRoutes({
      path: '/games/survivor/userPredictions',
      methods: [apigateway.HttpMethod.GET],
      integration: new integrations.HttpLambdaIntegration('get-user-predictions-integration', getUserPredictionsLambda),
      authorizer: authorizer,
    })
    httpApi.addRoutes({
      path: '/games/survivor/userPredictions/{sub}',
      methods: [apigateway.HttpMethod.GET],
      integration: new integrations.HttpLambdaIntegration('get-user-prediction-integration', getUserPredictionLambda),
      authorizer: authorizer,
    })
    httpApi.addRoutes({
      path: '/games/survivor/userPredictions',
      methods: [apigateway.HttpMethod.POST],
      integration: new integrations.HttpLambdaIntegration('set-user-prediction-integration', setUserPredictionLambda),
      authorizer: authorizer,
    })
    httpApi.addRoutes({
      path: '/games/survivor/predictions/complete',
      methods: [apigateway.HttpMethod.POST],
      integration: new integrations.HttpLambdaIntegration('complete-prediction-integration', completePredictionLambda),
      authorizer: authorizer,
    })
    httpApi.addRoutes({
      path: '/games/survivor/leaderboard',
      methods: [apigateway.HttpMethod.GET],
      integration: new integrations.HttpLambdaIntegration('get-leaderboard-integration', getLeaderboardLambda),
      authorizer: authorizer,
    });
    httpApi.addRoutes({
      path: '/games/survivor/userInventory/{sub}',
      methods: [apigateway.HttpMethod.GET],
      integration: new integrations.HttpLambdaIntegration('get-user-inventory-integration', getUserInventoryLambda),
      authorizer: authorizer,
    });
    httpApi.addRoutes({
      path: '/games/survivor/userInventory',
      methods: [apigateway.HttpMethod.GET],
      integration: new integrations.HttpLambdaIntegration('get-all-user-inventories-integration', getAllUserInventoriesLambda),
      authorizer: authorizer,
    });
    httpApi.addRoutes({
      path: '/games/survivor/items/{sub}',
      methods: [apigateway.HttpMethod.POST],
      integration: new integrations.HttpLambdaIntegration('put-item-integration', putItemLambda),
      authorizer: authorizer,
    });

    // Muk Hunt API routes
    httpApi.addRoutes({
      path: '/games/mukhunt/hunt',
      methods: [apigateway.HttpMethod.GET],
      integration: new integrations.HttpLambdaIntegration('get-muk-hunt-integration', getMukHuntLambda),
      authorizer: authorizer,
    });
    httpApi.addRoutes({
      path: '/games/mukhunt/clues',
      methods: [apigateway.HttpMethod.POST],
      integration: new integrations.HttpLambdaIntegration('put-muk-hunt-clue-integration', putMukHuntClueLambda),
      authorizer: authorizer,
    });
    httpApi.addRoutes({
      path: '/games/mukhunt/clues/delete',
      methods: [apigateway.HttpMethod.POST],
      integration: new integrations.HttpLambdaIntegration('delete-muk-hunt-clue-integration', deleteMukHuntClueLambda),
      authorizer: authorizer,
    });
    httpApi.addRoutes({
      path: '/games/mukhunt/uploadUrl/{imageFileName}',
      methods: [apigateway.HttpMethod.GET],
      integration: new integrations.HttpLambdaIntegration('get-muk-hunt-upload-url-integration', getMukHuntUploadUrlLambda),
      authorizer: authorizer,
    });
    httpApi.addRoutes({
      path: '/games/mukhunt/submissions',
      methods: [apigateway.HttpMethod.POST],
      integration: new integrations.HttpLambdaIntegration('submit-muk-hunt-photo-integration', submitMukHuntPhotoLambda),
      authorizer: authorizer,
    });
    httpApi.addRoutes({
      path: '/games/mukhunt/submissions',
      methods: [apigateway.HttpMethod.GET],
      integration: new integrations.HttpLambdaIntegration('get-my-muk-hunt-submissions-integration', getMyMukHuntSubmissionsLambda),
      authorizer: authorizer,
    });
    httpApi.addRoutes({
      path: '/games/mukhunt/hints',
      methods: [apigateway.HttpMethod.POST],
      integration: new integrations.HttpLambdaIntegration('reveal-muk-hunt-hint-integration', revealMukHuntHintLambda),
      authorizer: authorizer,
    });
    httpApi.addRoutes({
      path: '/games/mukhunt/submissions/delete',
      methods: [apigateway.HttpMethod.POST],
      integration: new integrations.HttpLambdaIntegration('delete-muk-hunt-submission-integration', deleteMukHuntSubmissionLambda),
      authorizer: authorizer,
    });
    httpApi.addRoutes({
      path: '/games/mukhunt/submissions/all',
      methods: [apigateway.HttpMethod.GET],
      integration: new integrations.HttpLambdaIntegration('get-all-muk-hunt-submissions-integration', getAllMukHuntSubmissionsLambda),
      authorizer: authorizer,
    });

    // BattleTD API routes
    httpApi.addRoutes({
      path: '/games/battletd/leaderboard',
      methods: [apigateway.HttpMethod.GET],
      integration: new integrations.HttpLambdaIntegration('get-battletd-high-scores-integration', getBattleTDHighScoresLambda),
    });
    httpApi.addRoutes({
      path: '/games/battletd/scores',
      methods: [apigateway.HttpMethod.POST],
      integration: new integrations.HttpLambdaIntegration('submit-battletd-score-integration', submitBattleTDScoreLambda),
      authorizer: authorizer,
    });
    httpApi.addRoutes({
      path: '/games/battletd/saves',
      methods: [apigateway.HttpMethod.GET],
      integration: new integrations.HttpLambdaIntegration('get-battletd-saves-integration', getBattleTDSavesLambda),
      authorizer: authorizer,
    });
    httpApi.addRoutes({
      path: '/games/battletd/saves',
      methods: [apigateway.HttpMethod.POST],
      integration: new integrations.HttpLambdaIntegration('save-battletd-game-integration', saveBattleTDGameLambda),
      authorizer: authorizer,
    });
    httpApi.addRoutes({
      path: '/games/battletd/saves/delete',
      methods: [apigateway.HttpMethod.POST],
      integration: new integrations.HttpLambdaIntegration('delete-battletd-save-integration', deleteBattleTDSaveLambda),
      authorizer: authorizer,
    });

    // Image API routes
    httpApi.addRoutes({
      path: '/images/uploadUrl/{imageFileName}',
      methods: [apigateway.HttpMethod.GET],
      integration: new integrations.HttpLambdaIntegration('get-image-upload-url-integration', getImageUploadUrl),
      authorizer: authorizer,
    });
    httpApi.addRoutes({
      path: '/images/metadata',
      methods: [apigateway.HttpMethod.POST],
      integration: new integrations.HttpLambdaIntegration('put-image-metadata-integration', putImageMetadata),
      authorizer: authorizer,
    });
    httpApi.addRoutes({
      path: '/images/metadata',
      methods: [apigateway.HttpMethod.GET],
      integration: new integrations.HttpLambdaIntegration('get-all-images-metadata-integration', getAllImagesMetadata),
      authorizer: authorizer,
    })

    // Outputs - e.g. userpoolId, clientId, apiUrls, to be fed into the website stack
    new CfnOutput(this, 'user-pool-id-output', {
      value: auth.userPool.userPoolId,
      description: 'The id for the created user pool',
      exportName: `userPoolId-${props.domain}`,
    });
    new CfnOutput(this, 'user-pool-client-id-output', {
      value: auth.client.userPoolClientId,
      description: 'The client id for the photographer website app',
      exportName: `userPoolClientId-${props.domain}`,
    });
    new CfnOutput(this, 'api-url-output', {
      value: httpApi.url!,
      description: 'The base URL for the photographer API',
      exportName: `apiUrl-${props.domain}`,
    })
  }
}