//helpers/tenantQuery.js
exports.withTenant = (query, tenantId) => {
  return query.setOptions({ _tenantId: tenantId });
};

//  aggregation 
exports.withTenantAggregation = (pipeline, tenantId) => {
  return [
    { $match: { tenantId } },
    ...pipeline
  ];
};