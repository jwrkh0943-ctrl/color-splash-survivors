// v19 결제·광고 어댑터
// - TWA(Chrome 101+)에서 Google Play Digital Goods API + Payment Request 로 인앱결제를 처리할 수 있게 구조만 분리해 둔다.
// - 판매자 계정 전환 전에는 BILLING_LIVE = false 로 두어, 기존처럼 '무료 체험' 심사 안전 모드로 동작한다.
// - 실결제를 켤 때: Play Console 에 상품 ID 를 등록하고 아래 BILLING_LIVE 를 true 로 바꾼 뒤,
//   purchaseToken 을 백엔드에서 Google Play Developer API 로 검증·acknowledge 하는 서버를 연결해야 한다.
//   (3일 안에 acknowledge 하지 않으면 Google 이 자동 환불·회수한다.)
window.Billing = (() => {
  const BILLING_LIVE = false; // 심사 안전 모드: 실제 결제창을 띄우지 않음
  const ADS_LIVE = false;     // 보상형 광고: TWA 브리지(AndroidAds)가 붙기 전까지 시뮬레이션
  const PLAY_BILLING = 'https://play.google.com/billing';

  // Play Console 에 등록할 상품 ID 후보 (가격은 실제 등록 가격과 무관한 참고값)
  const CATALOG = {
    gems_300: { type: 'consumable', price: '₩1,500', title: '💎 300' },
    gems_1000: { type: 'consumable', price: '₩4,900', title: '💎 1,000' },
    gems_3000: { type: 'consumable', price: '₩11,900', title: '💎 3,000' },
    no_ads_boost: { type: 'non-consumable', price: '₩3,900', title: '광고 제거 + 2배 부스트' },
    starter_bundle: { type: 'consumable', price: '₩1,500', title: '초보자 스타트 번들' },
    vip_membership: { type: 'non-consumable', price: '₩6,900', title: 'VIP 골드 멤버십' },
  };

  let service = null;
  let initPromise = null;

  // TWA 환경이면 Digital Goods 서비스를 잡아 둔다. 일반 브라우저·GitHub Pages 에서는 null.
  const init = () => {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      try {
        if (typeof window.getDigitalGoodsService === 'function') {
          service = await window.getDigitalGoodsService(PLAY_BILLING);
        }
      } catch (e) {
        service = null;
      }
      return service;
    })();
    return initPromise;
  };

  const isLive = () => BILLING_LIVE && !!service;

  const listProducts = async (skus) => {
    await init();
    if (isLive()) {
      try {
        const details = await service.getDetails(skus);
        return details.map((d) => ({
          sku: d.itemId,
          title: d.title,
          price: d.price ? `${d.price.value} ${d.price.currency}` : '',
          live: true,
        }));
      } catch (e) {
        return skus.map((sku) => ({ sku, ...(CATALOG[sku] || {}), live: false }));
      }
    }
    return skus.map((sku) => ({ sku, ...(CATALOG[sku] || {}), live: false }));
  };

  // 실제 결제: PaymentRequest(Play Billing) → purchaseToken → (소모품이면) consume
  const purchase = async (sku) => {
    await init();
    if (!isLive()) {
      // 심사 안전 모드: 무료 체험으로 즉시 성공 처리 (기존 동작 유지)
      return { ok: true, simulated: true, sku };
    }
    if (!window.PaymentRequest) return { ok: false, error: 'payment_request_unsupported', sku };
    try {
      const request = new PaymentRequest(
        [{ supportedMethods: PLAY_BILLING, data: { sku } }],
        { total: { label: 'Total', amount: { currency: 'KRW', value: '0' } } }
      );
      const response = await request.show();
      const token = response.details && response.details.purchaseToken;
      if (!token) {
        await response.complete('fail');
        return { ok: false, error: 'no_purchase_token', sku };
      }
      // TODO(실결제): 서버에서 purchases.products.acknowledge 로 검증·승인 후 complete('success') 한다.
      if (CATALOG[sku] && CATALOG[sku].type === 'consumable' && typeof service.consume === 'function') {
        await service.consume(token);
      }
      await response.complete('success');
      return { ok: true, simulated: false, sku, purchaseToken: token, needsBackendAck: true };
    } catch (e) {
      // AbortError = 사용자가 결제 시트를 닫음
      return { ok: false, error: (e && e.name) || 'purchase_failed', sku };
    }
  };

  // 보상형 광고 훅: TWA 브리지가 있으면 그쪽에 위임, 없으면 시뮬레이션
  const showRewardedAd = async () => {
    if (ADS_LIVE && window.AndroidAds && typeof window.AndroidAds.showRewarded === 'function') {
      try {
        const rewarded = await Promise.resolve(window.AndroidAds.showRewarded());
        return { rewarded: !!rewarded, simulated: false };
      } catch (e) {
        return { rewarded: false, simulated: false };
      }
    }
    return { rewarded: true, simulated: true };
  };

  init();

  return {
    BILLING_LIVE,
    ADS_LIVE,
    PLAY_BILLING,
    CATALOG,
    init,
    isLive,
    listProducts,
    purchase,
    showRewardedAd,
    hasService: () => !!service,
  };
})();
