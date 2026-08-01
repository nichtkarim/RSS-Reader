"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { settingsSchema, type SettingsInput } from "@/lib/validators";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTheme } from "next-themes";
import Link from "next/link";
import { toast } from "sonner";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<SettingsInput>({
    resolver: zodResolver(settingsSchema),
    defaultValues: { display_name: "Demo Nutzer", language: "de", timezone: "Europe/Berlin", theme: "system" },
  });

  async function onSubmit() {
    toast.success("Einstellungen gespeichert.");
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 overflow-y-auto p-6">
      <Card>
        <CardHeader>
          <CardTitle>Benutzereinstellungen</CardTitle>
          <CardDescription>Profil, Sprache und Darstellung.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="display_name" className="text-sm font-medium">Anzeigename</label>
              <Input id="display_name" {...register("display_name")} aria-invalid={!!errors.display_name} />
              {errors.display_name && <p className="text-xs text-destructive" role="alert">{errors.display_name.message}</p>}
            </div>
            <div className="space-y-1.5">
              <label htmlFor="timezone" className="text-sm font-medium">Zeitzone</label>
              <Input id="timezone" {...register("timezone")} />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Erscheinungsbild</label>
              <Select
                value={theme}
                onValueChange={(v) => {
                  setTheme(v);
                  setValue("theme", v as SettingsInput["theme"]);
                }}
              >
                <SelectTrigger aria-label="Erscheinungsbild">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="light">Hell</SelectItem>
                  <SelectItem value="dark">Dunkel</SelectItem>
                  <SelectItem value="system">System</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" disabled={isSubmitting}>Speichern</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Entwickler</CardTitle>
          <CardDescription>Webhooks und API-Schlüssel verwalten.</CardDescription>
        </CardHeader>
        <CardContent className="flex gap-2">
          <Button variant="outline" asChild><Link href="/settings/webhooks">Webhooks</Link></Button>
          <Button variant="outline" asChild><Link href="/settings/api-keys">API-Schlüssel</Link></Button>
          <Button variant="outline" asChild><Link href="/status">Systemstatus</Link></Button>
        </CardContent>
      </Card>
    </div>
  );
}
