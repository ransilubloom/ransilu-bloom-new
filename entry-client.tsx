import './globals.css';
import { hydrateRoot } from 'react-dom/client';
import Shell from './Shell';
import type { Route } from './routes';

// The route of this page is written into the HTML by the build as a JSON data block (not executable, so no inline script is needed).
const data = document.getElementById('rbn-route'), root = document.getElementById('root');
if (data && root) hydrateRoot(root, <Shell route={JSON.parse(data.textContent || '{}') as Route} />);
