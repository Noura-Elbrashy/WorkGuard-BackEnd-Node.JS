module.exports= function canManagePolicy(admin, policy){

   // 🌍 GLOBAL ADMIN
   if (admin.adminScope?.type === 'GLOBAL')
      return true;

   // 🟡 Branch admin rules:

   // ❌ ممنوع لمس global
   if (policy.scope === 'global')
      return false;

   // ❌ ممنوع role
   if (policy.scope === 'role')
      return false;

   // ✅ branch policy → فقط لو فرعه
   if (policy.scope === 'branch'){

      return admin.adminScope?.branches
         ?.map(String)
         .includes(String(policy.scopeId));
   }

   // future proof
   if (policy.scope === 'user'){
      return admin.adminScope?.branches
         ?.map(String)
         .includes(String(policy.scopeId));
   }

   return false;
};
