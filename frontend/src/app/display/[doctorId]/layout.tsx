export default function DisplayLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen bg-white text-slate-900 overflow-hidden font-sans selection:bg-blue-500/30">
      {children}
    </div>
  )
}
