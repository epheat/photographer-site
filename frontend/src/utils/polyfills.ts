// Safari only supports URL.canParse from version 17. Amplify's REST client calls it on every
// request and reports the resulting TypeError as "API name is invalid", so without this no API
// call works on older iPads and iPhones.
if (typeof URL.canParse !== 'function') {
  URL.canParse = (url: string | URL, base?: string | URL): boolean => {
    try {
      new URL(url, base);
      return true;
    } catch {
      return false;
    }
  };
}
