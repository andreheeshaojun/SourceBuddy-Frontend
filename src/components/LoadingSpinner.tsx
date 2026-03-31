export default function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center w-full h-full min-h-64">
      <div className="relative">
        <div className="w-10 h-10 rounded-full border-4 border-slate-200" />
        <div className="w-10 h-10 rounded-full border-4 border-blue-600 border-t-transparent animate-spin absolute inset-0" />
      </div>
    </div>
  )
}
