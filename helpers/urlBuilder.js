//helpers/urlBuilder.js


exports.buildFrontendUrl = (tenant, path = '') => {
  const base = process.env.FRONTEND_BASE_DOMAIN || 'localhost:5173';
  // return `http://${tenant.subdomain}.${base}${path}`;

  const protocol =
process.env.NODE_ENV === "production"
? "https"
: "http";

const domain =
    process.env.WORKGUARD_DOMAIN || 'localhost:5173';
    
  return `${protocol}://${tenant.subdomain}.${domain}${path}`;


};

