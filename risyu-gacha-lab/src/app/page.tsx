"use client";
import { ticketText } from "@/lib/currency";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/supabase/auth";
import { useGame } from "@/lib/demo/useGame";
import { useCatalog } from "@/lib/catalog";
import { DEFAULT_EQUIPMENT, layerAdjustments, layerUrls, type Equipment } from "@/lib/avatar/equipment";
import { Avatar } from "@/components/Avatar";
import { Loading } from "@/components/Loading";
import { sb, supabaseConfigured } from "@/lib/supabase/client";
import { loadPartnerEquipment } from "@/lib/supabase/remote";

export default function Home() {
  const { state, loadError, reset, demo } = useGame();
  const { userId, signOut, isAdmin } = useAuth();
  const { items: ITEMS, allItemById, defaultEquipment } = useCatalog();
  const [partnerEquipment, setPartnerEquipment] = useState<Equipment | null>(null);
  const [partnerError, setPartnerError] = useState("");
  const [partnerRealtimeError, setPartnerRealtimeError] = useState("");
  useEffect(() => {
    if (!supabaseConfigured) {
      setPartnerEquipment(DEFAULT_EQUIPMENT);
      return;
    }
    if (!userId) return;
    let active = true;
    const refreshPartner = async () => {
      try {
        const equipment = await loadPartnerEquipment(userId);
        if (active) {
          setPartnerEquipment(equipment);
          setPartnerError("");
        }
      } catch {
        if (active) setPartnerError("相手のアバターを読み込めませんでした。通信を確認してください");
      }
    };
    void refreshPartner();
    const channel = sb()
      .channel(`partner-avatar:${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "avatar_equipment" }, () => {
        void refreshPartner();
      })
      .subscribe((status) => {
        if (active) {
          if (status === "SUBSCRIBED") setPartnerRealtimeError("");
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            setPartnerRealtimeError("相手のアバター更新を受信できません。通信を確認してください");
          }
        }
      });
    return () => {
      active = false;
      void sb().removeChannel(channel);
    };
  }, [userId]);
  if (!state) return loadError ? <p className="p-8 text-center">{loadError}</p> : <Loading />;
  const ownedKinds = ITEMS.filter((i) => state.owned[i.id]).length;
  const rate = ITEMS.length ? Math.round((ownedKinds / ITEMS.length) * 100) : 0;
  if (!partnerEquipment && !partnerError) return <Loading />;
  const displayedPartnerEquipment = partnerEquipment ?? defaultEquipment;
  return (
    <main className="gacha-home space-y-5">
      <header className="gacha-home-header">
        <h1 className="gacha-title"><img src="/ui/title.png" alt="Risyu+ ガチャ" /></h1>
        <div className="currency-pill" aria-label={`所持チケット ${ticketText(state.coins)}`}>
          <img src="/ui/ticket.png" alt="" aria-hidden="true" className="currency-ticket" />
          <b>{state.coins.toLocaleString()}</b><small>チケット</small>
        </div>
      </header>

      <section className="avatar-stage" aria-label={`${state.nickname}さんの現在のアバター`}>
        <div className="stage-sparkle stage-sparkle-a" aria-hidden="true">✦</div>
        <div className="stage-sparkle stage-sparkle-b" aria-hidden="true">✧</div>
        <div className="avatar-shadow avatar-shadow-self" aria-hidden="true" />
        <div className="avatar-shadow avatar-shadow-partner" aria-hidden="true" />
        <div className="avatar-motion avatar-motion-self" aria-label="自分のキャラ">
          <Avatar
            scale={2}
            layers={layerUrls(state.equipment, (id) => allItemById.get(id))}
            adjustments={layerAdjustments(state.equipment, (id) => allItemById.get(id))}
          />
        </div>
        <div className="avatar-motion avatar-motion-partner" aria-label="相手のキャラ">
          <Avatar
            scale={2}
            layers={layerUrls(displayedPartnerEquipment, (id) => allItemById.get(id))}
            adjustments={layerAdjustments(displayedPartnerEquipment, (id) => allItemById.get(id))}
          />
        </div>
        <div className="avatar-status">
          <span>図鑑 {rate}%</span>
        </div>
      </section>
      {(partnerError || partnerRealtimeError) && (
        <p role="status" className="text-center text-xs text-berry">{partnerError || partnerRealtimeError}</p>
      )}

      <section className="home-menu-section" aria-label="メニュー">
        <div className="section-heading compact">
          <div><p>ROOM MENU</p><h2>メニュー</h2></div>
        </div>
        <div className="home-menu-grid">
          <Link href="/gacha" className="home-menu-card">
            <span className="home-menu-icon"><img src="/ui/gacha.png" alt="" aria-hidden="true" className="" /></span><span>ガチャ</span>
          </Link>
          <Link href="/dress" className="home-menu-card">
            <span className="home-menu-icon"><img src="/ui/dress.png" alt="" aria-hidden="true" className="" /></span><span>お着換え</span>
          </Link>
          <Link href="/dex" className="home-menu-card">
            <span className="home-menu-icon"><img src="/ui/dex.png" alt="" aria-hidden="true" className="" /></span><span>図鑑</span>
          </Link>
          <Link href="/album" className="home-menu-card">
            <span className="home-menu-icon"><img src="/ui/album.png" alt="" aria-hidden="true" className="" /></span><span>アルバム</span>
          </Link>
          {isAdmin && (
            <Link href="/admin" className="home-menu-card home-menu-admin">
              <span className="home-menu-icon"><img src="/ui/admin.png" alt="" aria-hidden="true" className="" /></span><span>管理者メニュー</span>
            </Link>
          )}
        </div>
      </section>

      {demo
        ? <button className="mx-auto block text-xs underline opacity-60" onClick={() => confirm("デモデータを初期化しますか？") && reset()}>デモデータを初期化</button>
        : <button className="mx-auto block min-h-11 text-xs underline opacity-60" onClick={signOut}>ログアウト</button>}
    </main>
  );
}
