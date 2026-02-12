module.exports = function buildPolicyScopeFilter(admin){

   if (admin.adminScope?.type === 'GLOBAL'){
      return {};
   }

   const allowed =
      admin.adminScope.branches.map(String);

   return {
      $or: [

         { scope: 'global' }, // allowed to SEE
               { scope:'role' },


         {
            scope: 'branch',
            scopeId: { $in: allowed }
         }

      ]
   };
};
