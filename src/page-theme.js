export const normalizeTheme=value=>value==='light'?'light':'dark';
export function applyPageTheme(doc,value){
 const theme=normalizeTheme(value),scheme=theme==='light'?'only light':'dark',color=theme==='light'?'#f6f8fa':'#101c22',root=doc.documentElement;
 root.dataset.theme=theme;root.style.colorScheme=scheme;root.style.backgroundColor=color;
 for(const [name,content] of [['color-scheme',scheme],['theme-color',color]]){let meta=doc.querySelector(`meta[name="${name}"]`);if(!meta){meta=doc.createElement('meta');meta.name=name;doc.head.append(meta);}meta.content=content;}
 return theme;
}
