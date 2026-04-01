
//services/subdomain.service.js
function generateSubdomain(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, '-')
    .substring(0, 30);
}

module.exports = { generateSubdomain };