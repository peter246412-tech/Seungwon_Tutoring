import type {NextConfig} from 'next';
const config:NextConfig={
  poweredByHeader:false,
  logging:{incomingRequests:false},
  async headers(){return [{source:'/:path*',headers:[
    {key:'Referrer-Policy',value:'no-referrer'},
    {key:'Cache-Control',value:'private, no-store'},
    {key:'X-Robots-Tag',value:'noindex, nofollow'},
    {key:'Content-Security-Policy',value:"frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'"}
  ]}]}
};
export default config;
