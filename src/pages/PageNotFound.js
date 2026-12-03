import { Link } from 'react-router-dom';
import '../styles/404.css';

function PageNotFound() {
    return (
        <main className="page notfound">
            <h1 className="fourofour">404</h1>
            <h2 className="page-not-found">Page not found</h2>
            <p className="page-not-found-text">The page you are looking for does not exist or has moved.</p>
            <div className="card-actions">
                <Link className="btn" to="/">Go home</Link>
                <Link className="btn btn-outline" to="/gallery">View gallery</Link>
            </div>
        </main>
    );
}

export default PageNotFound;
