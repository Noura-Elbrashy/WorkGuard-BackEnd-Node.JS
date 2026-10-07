


// helpers/urlBuilder.js

exports.buildFrontendUrl = (tenant, path = '') => {
  const protocol =
    process.env.NODE_ENV === 'production'
      ? 'https'
      : 'http';

  const rootDomain =
    process.env.WORKGUARD_ROOT_DOMAIN ||
    'localhost:5173';

  const systemSlug =
    process.env.WORKGUARD_SLUG ||
    'workguard';

  // Production:
  // workguard-company-name.mokamu.com
  //
  // Local:
  // company-name.localhost:5173
  if (process.env.NODE_ENV !== 'production') {
    return `${protocol}://${tenant.subdomain}.${rootDomain}${path}`;
  }

  return `${protocol}://${systemSlug}-${tenant.subdomain}.${rootDomain}${path}`;
};