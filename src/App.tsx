import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { TooltipProvider, Toaster } from '@/components/ui'
import { HomePage, ProjectsPage, EditorPage, ProfilePage, AboutPage } from '@/pages'

/**
 * The prefix the app is served under.
 *
 * The router needs it: without it, a page at /sketchforge/projects is a
 * path the router does not know, and nothing is drawn. The trailing slash
 * is dropped, because the router compares the prefix with the path as it
 * is.
 */
const BASENAME = import.meta.env.BASE_URL.replace(/\/+$/, '')

function App() {
  return (
    <TooltipProvider>
      <BrowserRouter basename={BASENAME}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/editor/:projectId" element={<EditorPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/about" element={<AboutPage />} />
        </Routes>
      </BrowserRouter>
      <Toaster />
    </TooltipProvider>
  )
}

export default App
