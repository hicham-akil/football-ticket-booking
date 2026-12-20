import { defineConfig } from 'vite';
export default defineConfig({
 server:{host:'0.0.0.0',port:5173,strictPort:true,
  fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/bi/**','**/*.pbix','**/backend/**']},
  proxy:{'/api':{target:process.env.API_PROXY_TARGET||'http://localhost:8080',changeOrigin:true}}
 }
});
