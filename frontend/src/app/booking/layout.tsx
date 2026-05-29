export default function BookingLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div
      className="min-h-screen"
      style={{ backgroundColor: 'rgb(var(--muted))' }}
    >
      <div className="max-w-[480px] mx-auto min-h-screen bg-white shadow-xl relative flex flex-col">
        {children}
      </div>
    </div>
  )
}
