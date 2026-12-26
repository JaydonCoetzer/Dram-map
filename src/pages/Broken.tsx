/** Shown if a page fails to draw. Plain links, so it works even when the app itself is stuck. */
export function Broken() {
  return (
    <div className="wrap py-20 text-center">
      <h1 className="text-4xl font-extrabold">This page didn't load</h1>
      <p className="mt-3 text-lg text-mute">Your ratings are safe. Please try again.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button className="btn btn-main" onClick={() => window.location.reload()}>
          Try again
        </button>
        <a href="/" className="btn">
          Go to the home page
        </a>
      </div>
    </div>
  );
}
