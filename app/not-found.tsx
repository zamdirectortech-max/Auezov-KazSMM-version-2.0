"use client";
import Link from "next/link";
import {useLocale} from "@/components/locale-provider";
import {translate} from "@/lib/words";
export default function NotFound(){
 const t=translate(useLocale().locale);
 return <main className="studio loading"><section className="card stack"><h1>404</h1><p>{t("notFound")}</p><Link href="/dashboard">{t("home")}</Link></section></main>
}