import {NextResponse} from "next/server";
export function POST(){return NextResponse.json({error:"Use /api/v1/assistant"},{status:410})}
