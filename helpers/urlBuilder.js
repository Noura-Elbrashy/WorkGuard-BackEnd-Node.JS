//helpers/urlBuilder.js


exports.buildFrontendUrl = (tenant, path = '') => {
  const base = process.env.FRONTEND_BASE_DOMAIN || 'localhost:5173';
  return `http://${tenant.subdomain}.${base}${path}`;
};

