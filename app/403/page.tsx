"use client";
import Link from "next/link";
import {useLocale} from "@/components/locale-provider";
import {translate} from "@/lib/words";
export default function Forbidden(){
 const t=translate(useLocale().locale);
 return <main className="studio loading"><section className="card stack"><h1>403</h1><p>{t("forbidden")}</p><Link href="/dashboard">{t("home")}</Link></section></main>
}