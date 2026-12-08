// Run with: npx convex@latest run --prod --inline-query "$(cat scripts/get-prod-counts.js)"
const tables = ['users', 'authors', 'books', 'publishers', 'images', 'notifications', 'follows', 'profiles', 'comments', 'group_members'];
const results = {};
for (const t of tables) {
  const count = await ctx.db.query(t).count();
  results[t] = count;
}
return results;
