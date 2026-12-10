import { defineConfig } from 'vite';
export default defineConfig({base:'./',build:{assetsInlineLimit:0,target:['chrome80','safari14']},server:{proxy:{'/socket.io':{target:'http://localhost:3000',ws:true}}}});
