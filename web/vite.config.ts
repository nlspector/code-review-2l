import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import * as fs from 'fs';
import * as path from 'path';

// Plugin to serve review data from filesystem
function serveReviewData() {
  return {
    name: 'serve-review-data',
    configureServer(server: any) {
      server.middlewares.use('/api/review', (req: any, res: any, next: any) => {
        // Get the review path from query string: /api/review?path=/path/to/.claude/review&file=state.json
        const url = new URL(req.url, 'http://localhost');
        const reviewPath = url.searchParams.get('path');
        const file = url.searchParams.get('file');

        if (!reviewPath || !file) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: 'Missing path or file parameter' }));
          return;
        }

        const filePath = path.join(reviewPath, file);

        // Security: only allow reading from .claude/review directories
        if (!filePath.includes('.claude/review')) {
          res.statusCode = 403;
          res.end(JSON.stringify({ error: 'Access denied' }));
          return;
        }

        try {
          const content = fs.readFileSync(filePath, 'utf8');
          res.setHeader('Content-Type', 'application/json');
          res.end(content);
        } catch (e) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: 'File not found' }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), serveReviewData()],
  server: {
    port: 3000,
    open: true,
  },
  build: {
    outDir: 'dist',
  },
});
