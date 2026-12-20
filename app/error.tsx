"use client";
import {useLocale} from "@/components/locale-provider";
import {translate} from "@/lib/words";
export default function ApplicationError({reset}:{reset:()=>void}){
 const t=translate(useLocale().locale);
 return <main className="studio loading"><section className="card stack"><h1>{t("error")}</h1><button onClick={reset}>{t("retry")}</button></section></main>
}