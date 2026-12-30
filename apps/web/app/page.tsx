import { brand } from '@senfonline/design-tokens';
import { messages } from '@senfonline/i18n';

export default function Home() {
  return (
    <main className="min-h-screen grid place-items-center px-6" style={{ color: brand.navy }}>
      <section className="w-full max-w-lg">
        <p className="font-semibold text-sm" style={{ color: brand.teal }}>SenfOnline</p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight">{messages.en.foundationTitle}</h1>
        <p className="mt-4 text-slate-600">{messages.en.foundationDescription}</p>
      </section>
    </main>
  );
}
