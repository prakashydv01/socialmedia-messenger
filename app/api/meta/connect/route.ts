   import { NextResponse } from "next/server";
   import { randomBytes } from "crypto";
   import { supabaseServer } from "@/lib/supabase/server";

   // Starts "Continue with Facebook" for the signed-in business.
   export async function GET() {
     const sb = await supabaseServer();
     const { data: { user } } = await sb.auth.getUser();
     if (!user) return NextResponse.redirect(`${process.env.APP_URL}/login`);

     const state = randomBytes(16).toString("hex");
     const url = new URL(`https://www.facebook.com/${process.env.META_GRAPH_VERSION || "v21.0"}/dialog/oauth`);
     url.searchParams.set("client_id", process.env.META_APP_ID!);
     url.searchParams.set("redirect_uri", `${process.env.APP_URL}/api/meta/callback`);
     url.searchParams.set("state", state);

     if (process.env.META_LOGIN_CONFIG_ID) {
       // Facebook Login for Business
       url.searchParams.set("config_id", process.env.META_LOGIN_CONFIG_ID);
       url.searchParams.set("response_type", "code");
       url.searchParams.set("override_default_response_type", "true");
     } else {
       url.searchParams.set("scope", [
         "pages_show_list", "pages_messaging", "pages_manage_metadata", "pages_read_engagement",
         "instagram_basic", "instagram_manage_messages", "business_management",
       ].join(","));
     }

     const res = NextResponse.redirect(url);
     res.cookies.set("meta_state", state, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 600, path: "/" });
     return res;
   }