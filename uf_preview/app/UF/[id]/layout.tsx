
import type { Metadata } from 'next'
import { ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css';
import { LanguageProvider } from '../../components/languageContext';
import LayoutDecider from '../../components/Layout/LayoutDecider';
import { GlobalProvider } from '@/context/GlobalContext';
import { EventBusProvider } from '@/context/EventBusContext';
import { ThemeWrapper } from '@/components/ThemeWrapper';
import { cookies } from 'next/headers';
import { COOKIE_PREFIX } from '@/lib/cookies';
import { GetSetupKey } from '../../utils/setUpKey';
import { previewStore } from '@/lib/previewStore';

// The browser tab shows the screen's name (sent with the code by the uf_preview_new plugin).
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const title = previewStore.title[id] || 'screenpreview'
  return { title, description: `Preview of ${title}` }
}

export default async function RootLayout({
  children
}: {
  children: React.ReactNode
}) {
  const cookieStore = await cookies()
  const tokenParam = cookieStore.get(`${COOKIE_PREFIX}_token`)?.value
  console.log(tokenParam , "token param from layout");

  return (
  <GlobalProvider tokenParam={tokenParam ?? ""}>
    <EventBusProvider>
      <ThemeWrapper>
      <LanguageProvider>
        <GetSetupKey>
        <div className=''>
          <LayoutDecider 
            mode='detached' 
            navigationStyles='vertical' 
            sidebarStyle='compact'
            >
            <div>
              <main>{children}</main>    
            </div>      
              <ToastContainer />
            </LayoutDecider>
          </div>
        </GetSetupKey>
      </LanguageProvider>
      </ThemeWrapper>
    </EventBusProvider>
  </GlobalProvider>
  )
}
