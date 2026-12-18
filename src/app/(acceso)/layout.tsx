export default function LayoutAcceso({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-marca-900 via-marca-700 to-marca-500 p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center text-white">
          <div className="text-3xl">✈︎</div>
          <h1 className="mt-1 text-xl font-semibold">Agencia de Viajes</h1>
          <p className="text-sm text-marca-100">Administración de ventas, reservas y pagos</p>
        </div>
        <div className="rounded-2xl bg-white p-6 shadow-xl">{children}</div>
      </div>
    </main>
  );
}
