<template>
  <div class="footer">
    <p>© Evan Heaton {{ year }}</p>
  </div>
</template>
<script>
export default {
  computed: {
    year() {
      return new Date().getFullYear();
    }
  }
}
</script>
<style lang="scss" scoped>
.footer {
  margin-top: 20px;
  text-align: center;
}
</style>