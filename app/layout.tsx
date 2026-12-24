import './globals.css';
export const metadata={title:'영어 과외'};
export default function Layout({children}:{children:React.ReactNode}){
  return <html lang="ko"><body>{children}</body></html>
}
