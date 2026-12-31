import './globals.css';
export const metadata={title:'승원의 영어 공부'};
export default function Layout({children}:{children:React.ReactNode}){
  return <html lang="ko"><body>{children}</body></html>
}
