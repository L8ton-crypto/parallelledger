export default function NotFound() {
  return (
    <div className="text-center py-16">
      <h1 className="text-xl text-neutral-100">Run not found</h1>
      <p className="text-neutral-500 mt-2 text-sm">It may have expired (14-day retention) or belonged to a different session cookie.</p>
      <a href="/" className="mt-4 inline-block text-violet-400 hover:text-violet-300">Upload another run</a>
    </div>
  );
}
