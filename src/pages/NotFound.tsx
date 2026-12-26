import { Link } from 'react-router-dom';

export function NotFound({ title = "We can't find that page" }: { title?: string }) {
  return (
    <div className="wrap py-20 text-center">
      <h1 className="text-4xl font-extrabold">{title}</h1>
      <p className="mt-3 text-lg text-mute">The link may be old or mistyped.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/whiskies" className="btn btn-main">
          Browse whiskies
        </Link>
        <Link to="/" className="btn">
          Go to the home page
        </Link>
      </div>
    </div>
  );
}
