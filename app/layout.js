export const metadata = {
  title: 'Voice Command Shopping',
  description: 'Manage your shopping list with voice commands'
}

export default function RootLayout({ children }){
  return (
    <html lang="en">
      <head />
      <body style={{margin:0,fontFamily:'Inter, system-ui, sans-serif'}}>
        {children}
      </body>
    </html>
  )
}
