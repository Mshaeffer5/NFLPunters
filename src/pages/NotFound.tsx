import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="py-10">
      <h1 className="display text-[48px]">This page isn't on the field.</h1>
      <p className="mt-3 text-ink-2">
        The link may be out of date.{" "}
        <Link className="link" to="/">
          Go to the home page
        </Link>{" "}
        or{" "}
        <Link className="link" to="/leaderboard">
          open the leaderboard
        </Link>
        .
      </p>
    </div>
  );
}
