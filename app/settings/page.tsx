import PageHeader from "@/components/PageHeader";
import ThemePicker from "@/components/ThemePicker";
import OddsToggle from "@/components/OddsToggle";
import FunReminders from "@/components/FunReminders";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div>
      <PageHeader title="Settings" subtitle="Saved on this phone" back="/account" />
      <section className="metal-card m-4 p-4">
        <h2 className="text-[16px] font-bold text-ink">App colours</h2>
        <p className="mb-3 mt-0.5 text-[13px] text-steel-500">Pick the look you like. It changes straight away.</p>
        <ThemePicker />
      </section>
      <OddsToggle />
      <FunReminders />
    </div>
  );
}
