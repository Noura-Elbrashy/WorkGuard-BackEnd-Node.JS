// module.exports = function tenantPlugin(schema) {

//   function autoFilter(next) {
//     const tenantId = this.options?._tenantId;

//     if (!tenantId) {
//       return next(new Error('TenantId is required for this query'));
//     }

//     this.setQuery({
//       ...this.getQuery(),
//       tenantId
//     });

//     next();
//   }

//   schema.pre('find', autoFilter);
//   schema.pre('findOne', autoFilter);
//   schema.pre('findOneAndUpdate', autoFilter);
//   schema.pre('countDocuments', autoFilter);
// };

//plugins/tenant.plugin.js
module.exports = function tenantPlugin(schema) {

  function autoFilter(next) {
    const tenantId = this.options?._tenantId;

    // ✅ لو مفيش tenant → سيب الكويري عادي
    if (!tenantId) return next();

    // ✅ لو already فيه tenantId → متضيفش تاني
    if (this.getQuery().tenantId) return next();

    this.setQuery({
      ...this.getQuery(),
      tenantId
    });

    next();
  }

  schema.pre('find', autoFilter);
  schema.pre('findOne', autoFilter);
  schema.pre('findOneAndUpdate', autoFilter);
  schema.pre('countDocuments', autoFilter);
};