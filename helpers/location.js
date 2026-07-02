// //helpers/location.js
// const getDistance = (from, to) => {
//   const R = 6371e3; // Earth's radius in meters
//   const φ1 = (from.lat * Math.PI) / 180;
//   const φ2 = (to.lat * Math.PI) / 180;
//   const Δφ = ((to.lat - from.lat) * Math.PI) / 180;
//   const Δλ = ((to.lng - from.lng) * Math.PI) / 180;

//   const a =
//     Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
//     Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
//   const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
//   return R * c; // Distance in meters
// };

// exports.isWithinRadius = (userLocation, branchLocation, radius , accuracy = 0) => {


//   if (!userLocation || !branchLocation || !radius) {
//     console.error("Invalid location data:", { userLocation, branchLocation, radius,accuracy });
//     return false;
//   }
  
//   const distance = getDistance(userLocation, branchLocation);

//   //  هامش أمان بناءً على دقة الجهاز
//   // أقصىاه 100 متر
//    const tolerance = Math.min(accuracy || 0, 100);

//   const effectiveRadius = radius + tolerance;

//   // return distance <= radius;
//     return distance <= effectiveRadius;

// };


//helpers/location.js
const getDistance = (from, to) => {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = (from.lat * Math.PI) / 180;
  const φ2 = (to.lat * Math.PI) / 180;
  const Δφ = ((to.lat - from.lat) * Math.PI) / 180;
  const Δλ = ((to.lng - from.lng) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) ** 2 +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

exports.isWithinRadius = (userLocation, branchLocation, radius, accuracy = 0) => {
  if (!userLocation || !branchLocation || radius == null) {
    if (process.env.NODE_ENV === 'development') {
      console.error("Invalid location data:", { userLocation, branchLocation, radius, accuracy });
    }
    return false;
  }

  if (
    typeof userLocation.lat !== 'number' ||
    typeof userLocation.lng !== 'number' ||
    typeof branchLocation.lat !== 'number' ||
    typeof branchLocation.lng !== 'number'
  ) {
    return false;
  }

  const distance = getDistance(userLocation, branchLocation);

  const safeAccuracy = Math.max(0, accuracy || 0);
  const tolerance = Math.min(safeAccuracy, 100);

  const effectiveRadius = radius + tolerance;

  return distance <= effectiveRadius;
};