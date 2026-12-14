import { server } from './app.js';
const port = process.env.PORT || 3000;
server.listen(port, '127.0.0.1', () => console.log(`Demo running at http://localhost:${port}`));
