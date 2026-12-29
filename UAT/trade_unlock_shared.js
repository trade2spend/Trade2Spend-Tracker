// T2S-UAT shared trade-unlock engine (checkpoint stage1_posts_gatekeeper, 2026-10-25)
// Single source of truth for the paid_only trade-alert progressive-unlock rules.
// Loaded by UAT/uat.html as a browser <script> AND by Trading_Bot/server.js via
// require() on the VM — byte-identical logic in both places by construction, so the
// server's redaction decision can never drift from what the client would compute.
// parseFollowUpContent/extractTradeAlertFields/getFreeUnlockedFields/getMainContent are
// ported verbatim from UAT/uat.html — do not hand-edit one copy without the other; this
// IS the only copy. redactPostContent/redactReplyContent are new, server-side-only code:
// they mask ONLY the exact source character span of a locked value, found via each
// regex's own `d` (hasIndices) flag — never a re-search by parsed value — so a masked
// number can never collide with an unrelated unlocked number that happens to share the
// same value, and formatting quirks (trailing zeros etc.) can't leave a value unmasked
// (checkpoint stage1_posts_gatekeeper, Codex review round: the original re-search-by-value
// approach was rejected for exactly this reason).
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.T2SUnlock = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {

  // Every function below records WHERE (character span in the original `text`/`content`
  // argument) each sensitive value came from, alongside the parsed value itself — the
  // span is what redaction actually uses; the parsed value is what getFreeUnlockedFields
  // and the rest of the app logic use, exactly as before. Spans come from `match.indices`
  // (the `d` flag), so they always point at the EXACT matched group, not a guess.

  function parseFollowUpContent(text) {
    const lo = (text||'').toLowerCase().trim();
    const r = { type:'status', price:null, exitPct:null, slRevised:null, cmp:null,
                isHolding:false, holdCancelled:false, isFullExit:false, noLossPossible:false, isAdminUnlock:false,
                t1Hit:false, t2Hit:false, t3Hit:false, cmpCorrection:null,
                _priceSpan:null, _slSpan:null, _cmpSpan:null };
    if (!text) return r;
    if (text.includes('[T2S_UNLOCK]')) { r.isAdminUnlock = true; return r; }
    // checkpoint tv05_cmp_correction (2026-12-28, additive only — design doc:
    // Option and Equity-cash module/UAT/03_Implementation/Trade2Spend_TV05_Manual_CMP_Correction_Design.md).
    // New field, new independent branch — no existing field's value changes for any existing
    // input. Format: [CMPCORRECT:<new>:<old>:<adminMobile>:<reason>] — new/old/adminMobile never
    // contain a colon (numeric/mobile), reason is everything up to the closing bracket so a
    // colon inside the reason is never mis-split.
    const _cmpCorrectM = text.match(/^\[CMPCORRECT:([\d.]+):([\d.]+):([^:]*):([^\]]*)\]$/);
    if (_cmpCorrectM) {
        r.cmpCorrection = { new: parseFloat(_cmpCorrectM[1]), old: parseFloat(_cmpCorrectM[2]), adminMobile: _cmpCorrectM[3], reason: _cmpCorrectM[4] };
        return r;
    }
    const _negHoldRe = /\b(?:not|won'?t|will\s+not|wont|don'?t|dont|never)\b.{0,25}\bhold(?:ing)?\b.{0,20}\b(?:overnight|next\s+day|tomorrow)\b/i;
    // checkpoint tv09_hold_cancel (2026-12-28, additive only — see uat.html's identical dated
    // comment for the BLOCKER this fixes): holdCancelled is a NEW field, computed from the
    // already-existing _negHoldRe pattern, used by uat.html's isTradeFullyClosed() to let an
    // Admin explicitly cancel a prior overnight hold. Every existing field's value for any
    // existing content is unchanged — this only adds a new field alongside them.
    if (_negHoldRe.test(text)) r.holdCancelled = true;
    else if (/hold(?:ing)?\s+(?:for\s+)?(?:next\s+day|tomorrow|overnight|long(?:\s+term)?|positional|swing|marathon|long\s+hold)|(?:positional|swing)\s+trade|overnight\s+position/i.test(text))
        r.isHolding = true;
    const loNoFuture = lo.replace(/(?:till|until|if|when)\s+(?:the\s+)?(?:sl|stop\s*loss)\s+(?:is\s+)?(?:hit|triggered)/gi,'');
    if (/\bsl\b.{0,20}(?:hit|triggered|gone|breached)|stop[\s-]?loss.{0,15}(?:hit|triggered)/.test(loNoFuture)) { r.isFullExit=true; r.type='exit'; }
    if (/fully\s+exit|full\s+exit|position\s+clos|clos.*position|booked?\s+full|100\s*%\s*exit|exiting\s+full|exit\s+all/.test(lo)) { r.isFullExit=true; r.type='exit'; }
    if (/\bfully\s+out\b|trade\s+(?:is\s+)?(?:done|over|closed?)\b|exit(?:ed|ing)\s+(?:all|full(?:y)?|everything)|position\s+(?:done|over|exited?)|\ball\s+(?:closed?|out|done|exited?)/.test(lo)) { r.isFullExit=true; r.type='exit'; }
    if (/exit(?:ed|ing)\s+remaining|remaining\s+(?:exited?|booked?|clos(?:ed|ing)?)/.test(lo)) {
        const _hasSLSuffix = /\d+\s+as\s+(?:(?:my|the|a|an)\s+)?(?:sl|stop[\s-]?loss)\b/.test(lo);
        if (!_hasSLSuffix) { r.isFullExit=true; r.type='exit'; }
    }
    // `lo` is text.toLowerCase().trim() — case changes never shift character offsets, but
    // trim() does when there's leading whitespace. loOffset projects a `lo`-relative index
    // back onto the original `text` for span-based redaction.
    const loOffset = text.length - text.replace(/^\s+/, '').length;
    const em = lo.match(/(?:exit(?:ing|ed)?|book(?:ed|ing)?|clos(?:ed|ing)?)\s+(?:another\s+)?(\d+)\s*%/);
    if (em) { r.type='exit'; r.exitPct=parseInt(em[1]); }
    if (!r.isFullExit && !r.exitPct) {
        const exPriceM = lo.match(/\bexiting?\s+(?:with|at|@)\s*(?:₹\s*)?(\d{2,4}(?:\.\d+)?)/d);
        if (exPriceM) {
            const exitVal = parseFloat(exPriceM[1]);
            const [gs, ge] = exPriceM.indices[1];
            const afterStr = lo.slice(exPriceM.index + exPriceM[0].length, exPriceM.index + exPriceM[0].length + 25);
            const isSLPhrasing = /\bas\s+(?:(?:my|the|a|an)\s+)?(?:sl|stop[\s-]?loss|stoploss)\b/.test(afterStr);
            const cmpM = lo.match(/\bcmp\s*[=:]?\s*(?:₹\s*)?(\d{2,6}(?:\.\d+)?)/);
            const cmpDiffers = cmpM && Math.abs(parseFloat(cmpM[1]) - exitVal) > 0.5;
            if (isSLPhrasing || cmpDiffers) {
                r.slRevised = exitVal;
                r._slSpan = [loOffset + gs, loOffset + ge];
                if (!r.exitPct) r.type = 'sl_update';
            } else {
                r.isFullExit = true; r.type = 'exit'; r.price = exitVal;
                r._priceSpan = [loOffset + gs, loOffset + ge];
            }
        }
    }
    if (r.isFullExit && !r.price && !r.exitPct) {
        const slHitExitM = lo.match(/\bexit(?:ed|ing)?\b(?:\s+\S+){0,3}?\s+(?:with|at|@)\s*(?:₹\s*)?(\d{2,4}(?:\.\d+)?)/d);
        if (slHitExitM) {
            r.price = parseFloat(slHitExitM[1]);
            const [gs, ge] = slHitExitM.indices[1];
            r._priceSpan = [loOffset + gs, loOffset + ge];
        }
    }
    if (!r.price) {
        const wm = text.match(/(?:went|goes?|now at?|currently|trading at)\s+(?:to\s+)?(\d{2,4}(?:\.\d+)?)/id);
        if (wm) {
            const n=parseFloat(wm[1]);
            if(n>5&&n<9999){ r.price=n; r._priceSpan=wm.indices[1].slice(); }
        }
    }
    const lmSrc = text.replace(/^\s+/, '');
    const lm = lmSrc.match(/^(\d{2,4}(?:\.\d+)?)\+?\s*(?:[,\n\r\s]|$)/d);
    if (lm) {
        const n=parseFloat(lm[1]);
        if(n>5&&n<9999){
            r.price=n; if(r.type==='status') r.type=r.exitPct?'exit':'cmp_update';
            const [gs, ge] = lm.indices[1];
            r._priceSpan=[loOffset+gs, loOffset+ge];
        }
    }
    if (!r.price) {
        const pm = text.match(/(?:(?:at|@)\s*₹?\s*|₹\s*)(\d{2,4}(?:\.\d+)?)\b/id);
        if (pm) {
            const n=parseFloat(pm[1]);
            if(n>5&&n<9999){ r.price=n; r._priceSpan=pm.indices[1].slice(); }
        }
    }
    if (/sl\s+(?:to|at|moved?\s+to|revised?\s+to|of\s+remaining\s+to)\s+cost|modif[a-z]*\s+sl[^0-9]*to\s+cost|sl\s+at\s+entry|at\s+breakeven/i.test(text)) {
        r.slRevised='cost'; r.noLossPossible=true; if(!r.exitPct) r.type='sl_update';
    }
    if (!r.slRevised) {
        const slPats = [
            /(?:revised?|modif(?:y|ied|ying)|moved?|shifted?|new|updated?)\s+sl\s+(?:(?:of|for)\s+(?:\w+\s+){0,3})?(?:to\s+)?(\d+(?:\.\d+)?)/id,
            /\bsl\s+(?:revised?|modif(?:y|ied|ying)|moved?|shifted?|updated?)\s+(?:to\s+)?(\d+(?:\.\d+)?)/id,
            /sl\s+(?:to|of|at|now|=)\s*(\d+(?:\.\d+)?)/id,
            /stop[\s-]?loss\s+(?:to|at|now|revised?)\s*(\d+(?:\.\d+)?)/id,
            /moving\s+sl\s+to\s+(\d+(?:\.\d+)?)/id,
            /trail(?:ing)?\s+sl\b[:\s]*(\d+(?:\.\d+)?)/id,
            /sl\s+updated?\b[:\s]*(\d+(?:\.\d+)?)/id,
            /revised?\s+sl\b[:\s]*(\d+(?:\.\d+)?)/id,
            /(\d+(?:\.\d+)?)\s+as\s+(?:(?:my|the|a|an)\s+)?(?:sl|stop[\s-]?loss|stoploss)\b/id,
            /\bsl\s+(?:₹\s*)?(\d+(?:\.\d+)?)\b/id
        ];
        for (const p of slPats) {
            const m=text.match(p);
            if(m&&m[1]){
                r.slRevised=parseFloat(m[1]); if(!r.exitPct) r.type='sl_update';
                r._slSpan = m.indices[1].slice();
                break;
            }
        }
    }
    if (/no\s+loss\s+(?:possible|now)|can.t\s+lose/i.test(text)) r.noLossPossible=true;
    const cm = text.match(/cmp\s*[=:]?\s*(?:₹\s*)?(\d{2,6}(?:\.\d+)?)/id);
    if (cm) {
        const n=parseFloat(cm[1]);
        if(n>5){ r.cmp=n; r._cmpSpan=cm.indices[1].slice(); }
    }
    if (/\bt1\s*(?:hit|achieved|done|booked?|reached?)|\btarget[\s-]?1\s*(?:hit|done|achieved|reached?)/i.test(text)) r.t1Hit = true;
    if (/\bt2\s*(?:hit|achieved|done|booked?|reached?)|\btarget[\s-]?2\s*(?:hit|done|achieved|reached?)/i.test(text)) r.t2Hit = true;
    if (/\bt3\s*(?:hit|achieved|done|booked?|reached?)|\btarget[\s-]?3\s*(?:hit|done|achieved|reached?)/i.test(text)) r.t3Hit = true;
    return r;
  }

  function extractTradeAlertFields(content) {
    const f={instrument:null,strike:null,optType:null,expiry:null,entry:null,sl:null,action:null,
             _optTypeSpan:null,_entrySpan:null,_slSpan:null,_expirySpan:null};
    if (!content) return f;
    const lo = content.toLowerCase();
    if (/\bbuying\b|\bbuy\b/.test(lo)) f.action='BUY'; else if (/\bselling\b|\bsell\b/.test(lo)) f.action='SELL';
    if (/bank\s*nifty/i.test(content)) f.instrument='BANKNIFTY';
    else if (/\bnifty\b/i.test(content)) f.instrument='NIFTY';
    else if (/\bsensex\b/i.test(content)) f.instrument='SENSEX';
    else if (/\bfinnifty\b/i.test(content)) f.instrument='FINNIFTY';
    else if (/\bbankex\b/i.test(content)) f.instrument='BANKEX';
    const sm = content.match(/(?:nifty|banknifty|bank\s*nifty|sensex|finnifty)\s+(\d{4,6})/i);
    if (sm) f.strike = sm[1];
    if (!f.instrument) {
        const stockM = content.match(/\b([A-Z]{2,12})\s+(\d{3,7})\s+(?:Monthly|Weekly|Next\s+Weekly)?\s*(CE|PE)\b/id);
        if (stockM) {
            f.instrument = stockM[1].toUpperCase();
            if (!f.strike) f.strike = stockM[2];
            if (!f.optType) { f.optType = stockM[3].toUpperCase(); f._optTypeSpan = stockM.indices[3].slice(); }
        }
    }
    // Original is unconditional here (not gated by `if (!f.optType)`) — this generic check
    // always runs and its result wins over stockM's, since content containing a stockM-style
    // "RELIANCE 1280 CE" also always matches this plain /\bce\b/ check. Preserved verbatim:
    // whichever of these two runs last decides f.optType/f._optTypeSpan.
    const ceM = content.match(/\bce\b|\bcall\b/id);
    if (ceM) { f.optType='CE'; f._optTypeSpan = ceM.indices[0].slice(); }
    else {
        const peM = content.match(/\bpe\b|\bput\b/id);
        if (peM) { f.optType='PE'; f._optTypeSpan = peM.indices[0].slice(); }
    }
    let expiryM = null;
    if (/next\s+weekly/i.test(lo)) { f.expiry='Next Weekly'; expiryM = content.match(/next\s+weekly/id); }
    else if (/monthly/i.test(lo)) { f.expiry='Monthly'; expiryM = content.match(/monthly/id); }
    else if (/weekly/i.test(lo)) { f.expiry='Weekly'; expiryM = content.match(/weekly/id); }
    else if (/today.s?\s+expiry|expiry\s+today/i.test(lo)) { f.expiry="Today's Expiry"; expiryM = content.match(/today.s?\s+expiry|expiry\s+today/id); }
    if (!f.expiry) {
        const dm=content.match(/\b(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{4})\b/id);
        if(dm) { f.expiry=`${dm[1]} ${dm[2].charAt(0).toUpperCase()+dm[2].slice(1).toLowerCase()} ${dm[3]}`; expiryM = dm; }
    }
    if (expiryM) f._expirySpan = expiryM.indices[0].slice();
    const em = content.match(/\bat\s+(\d+(?:\.\d+)?)/id);
    if (em) {
        const n=parseFloat(em[1]);
        if(n>1&&n<9999){ f.entry=n; f._entrySpan=em.indices[1].slice(); }
    }
    const slm = content.match(/(below|above)\s+(\d{2,6}(?:\.\d+)?)/id);
    if (slm) {
        f.sl = parseFloat(slm[2]); f.slDirection = slm[1].toLowerCase();
        f._slSpan = slm.indices[2].slice();
    }
    if (!f.slDirection && f.action && f.optType) {
        const _bullish = (f.action==='BUY'&&f.optType==='CE')||(f.action==='SELL'&&f.optType==='PE');
        f.slDirection = _bullish ? 'below' : 'above';
    }
    const sustM = content.match(/for\s+(\d+)\s+min/i);
    if (sustM) f.slSustainMinutes = parseInt(sustM[1]);
    return f;
  }

  // ── EQUITY/CASH (Step 25, BRD v1.3.1 §6/§9/§10) ──────────────────────────
  // checkpoint step25_equitycash (2026-12-28): brand-new, additive functions for the
  // Equity/Cash trading feature. Reuses posts.post_type='trade_alert' (no new value, no DB
  // migration - the live posts_post_type_check constraint only allows trade_alert/follow_up/
  // market_update/general/banner and there is no way to run a migration from this codebase).
  // Equity/Cash posts are distinguished from Options posts purely by content: every Equity/Cash
  // trade post's content starts with the literal line "[EQUITY_TRADE]" - isEquityTradePost()
  // is the one shared discriminator both the existing Options pipeline (to exclude these posts)
  // and the new Equity/Cash pipeline (to include only these posts) must use.
  // Codex Round 1 finding: a prefix match (/^\[EQUITY_TRADE\]/) would also match
  // "[EQUITY_TRADE] something" tacked onto other content, and nothing in the Options posting
  // path formally reserves this string. Tightened to require the marker as the ENTIRE first
  // line, not merely a prefix.
  function isEquityTradePost(content) {
    const firstLine = (content || '').trim().split('\n')[0];
    return firstLine.trim() === '[EQUITY_TRADE]';
  }

  // Structured (not free-text/NLP) format, deliberately simple key:value lines - BRD's Equity/
  // Cash fields are too numerous and exact for the organic, regex-heavy approach Options uses.
  // Example:
  // [EQUITY_TRADE]
  // Stock: RELIANCE
  // Action: BUY
  // Entry Mode: Above
  // Entry Price: 1280
  // SL: 1250
  // Targets: T1=1310,T2=1340
  // Holding: Overnight
  // Publication CMP: 1265
  // Reason: Breakout above resistance
  //
  // "Publication CMP" (Codex Round 1 finding): BRD §6.1 requires the setup be validated at
  // creation/publication and blocks publication on invalid market data unless Admin supplies a
  // permitted manual publication CMP. Since no live cash-market LTP feed is exposed to the
  // client in this slice (see the implementation report §2d), the admin-supplied CMP at
  // creation time IS that permitted manual fallback, used only to validate the entry condition
  // isn't already satisfied at the moment of posting - not a live, continuously polled price.
  // checkpoint step25_equitycash_slice3 (2026-12-28): "Candle Timeframe" is a new, additive
  // field - only set when Entry Mode is "Candle-based" (BRD §6.2: candle timeframes are 5m/15m/
  // 30m/Daily/Weekly only, no custom intervals). Entry Mode itself stays a plain string, same as
  // before - the create form is what constrains which value gets written.
  function extractEquityTradeFields(content) {
    const f = { stock:null, action:null, entryMode:null, entry:null, sl:null,
                targets:{}, holding:'Overnight', reason:null, publicationCmp:null, candleTimeframe:null };
    if (!isEquityTradePost(content)) return f;
    const lines = (content || '').split('\n');
    for (const line of lines) {
      const m = line.match(/^([A-Za-z ]+):\s*(.*)$/);
      if (!m) continue;
      const key = m[1].trim().toLowerCase(), val = m[2].trim();
      if (key === 'stock') f.stock = val.toUpperCase();
      else if (key === 'action') f.action = /sell/i.test(val) ? 'SELL' : 'BUY';
      else if (key === 'entry mode') f.entryMode = val;
      else if (key === 'entry price') f.entry = parseFloat(val);
      else if (key === 'sl') f.sl = parseFloat(val);
      else if (key === 'holding') f.holding = /intraday/i.test(val) ? 'Intraday' : 'Overnight';
      else if (key === 'reason') f.reason = val || null;
      else if (key === 'publication cmp') f.publicationCmp = parseFloat(val);
      else if (key === 'candle timeframe') f.candleTimeframe = val || null;
      else if (key === 'targets') {
        val.split(',').forEach(part => {
          const tm = part.trim().match(/^T([123])=(\d+(?:\.\d+)?)$/i);
          if (tm) f.targets['T' + tm[1]] = parseFloat(tm[2]);
        });
      }
    }
    return f;
  }

  // Lifecycle follow-up markers for Equity/Cash - structured, not free-text, so Slice 2/3
  // (Custom Exit, Activity timeline, History, cancel/close reasons) have a solid base to build
  // on rather than needing to reshape Slice 1's data later (per the Step 25 scoping note).
  // [EQ_TRIGGERED:<price>]                    - admin confirms entry triggered at an observed price
  // [EQ_SL:<price>]                           - SL revision (old value recoverable from history)
  // [EQ_EXIT:<pctOfOriginal>:<price>:<label>] - a partial/target/custom exit, % against the
  //                                             ORIGINAL 100% position (never the remaining)
  // [EQ_HOLDTYPE:<Intraday|Overnight>]        - holding-type change
  // [EQ_CANCEL:<reasonCode>:<remarks>]        - cancellation (pre-entry only)
  // [EQ_CLOSE:<price>:<reasonCode>:<remarks>] - final closure (Codex Round 2, Slice 2: price
  //                                             made mandatory, this legend corrected to match)
  // [EQ_CMP:<price>]                          - Slice 2: a manual CMP refresh for an Active
  //                                             trade's display-only running P&L (BRD §8: "Active
  //                                             trades display running P&L"). There is no live
  //                                             stock LTP feed in this project (see the Step 25
  //                                             implementation report, §2d) - this gives Admin a
  //                                             way to update the reference price members see,
  //                                             on demand. Never used to auto-trigger entry/SL/
  //                                             targets - those remain admin-confirmed only via
  //                                             their own dedicated markers above.
  // checkpoint step25_equitycash_step26 (2026-12-28): BRD §6.2 - "Pending trade: Admin may edit
  // entry condition, trigger price and candle timeframe. Changes require explicit Save,
  // validation, old/new audit records and member notification." One combined marker (BRD's own
  // wording implies a single Save updates all three together) - entryMode values are from a
  // fixed set, never containing a colon, so the colon-delimited format is safe. candleTimeframe
  // is empty string when not applicable (price-based modes).
  // checkpoint equitycash_candle_condition_persistence (2026-12-29): "Closes Above"/"Closes
  // Below" added to the enum, additively — distinct, persisted Candle-based conditions (BRD
  // §6.2's own candle-based entry concept, previously collapsed into one generic "Candle-based"
  // value with no directional data). "Candle-based" itself is NOT removed from the enum: it
  // remains valid so every already-persisted record using it keeps parsing exactly as before,
  // unreinterpreted. New Equity/Cash admin creations now use Closes Above/Closes Below instead;
  // Candle-based stays readable (and still explicitly offered, unchanged, in the Manage/Edit
  // Entry picker) purely for backward compatibility with existing UAT records.
  // [EQ_EDIT_ENTRY:<entryMode>:<entryPrice>:<candleTimeframe>]
  function parseEquityFollowUp(content) {
    const r = { type:null, price:null, exitPct:null, exitLabel:null, holding:null, reasonCode:null, remarks:null, entryMode:null, candleTimeframe:null };
    const c = (content || '').trim();
    let m;
    if ((m = c.match(/^\[EQ_TRIGGERED:(\d+(?:\.\d+)?)\]$/))) { r.type='triggered'; r.price=parseFloat(m[1]); }
    else if ((m = c.match(/^\[EQ_SL:(\d+(?:\.\d+)?)\]$/))) { r.type='sl_revised'; r.price=parseFloat(m[1]); }
    else if ((m = c.match(/^\[EQ_EXIT:(\d+(?:\.\d+)?):(\d+(?:\.\d+)?):([^\]]*)\]$/))) { r.type='exit'; r.exitPct=parseFloat(m[1]); r.price=parseFloat(m[2]); r.exitLabel=m[3]||null; }
    else if ((m = c.match(/^\[EQ_HOLDTYPE:(Intraday|Overnight)\]$/i))) { r.type='holdtype'; r.holding=m[1]; }
    else if ((m = c.match(/^\[EQ_CANCEL:([^:]*):([^\]]*)\]$/))) { r.type='cancelled'; r.reasonCode=m[1]; r.remarks=m[2]||null; }
    // Codex Round 1 (Slice 2) finding: a Close Trade event with no price meant a trade closed
    // without a full set of EQ_EXIT legs had no valid final reference price. BRD §6.6: Close
    // Trade must "record exit CMP/time, final P&L" - the price is now mandatory in the marker
    // itself (unlike EQ_CANCEL, which stays priceless - BRD §6.6's "never-triggered trades" rule
    // means a pre-entry cancellation correctly shows no P&L at all, nothing to record a price
    // for). No existing caller posts [EQ_CLOSE:...] yet (Slice 3 scope) - safe to change format now.
    else if ((m = c.match(/^\[EQ_CLOSE:(\d+(?:\.\d+)?):([^:]*):([^\]]*)\]$/))) { r.type='closed'; r.price=parseFloat(m[1]); r.reasonCode=m[2]; r.remarks=m[3]||null; }
    else if ((m = c.match(/^\[EQ_CMP:(\d+(?:\.\d+)?)\]$/))) { r.type='cmp_update'; r.price=parseFloat(m[1]); }
    // checkpoint step25_equitycash_slice3 (2026-12-28): BRD §6.2 - "If a candle-based trade's
    // target levels are crossed before entry triggers, mark the trade Not Traded/Skipped." A
    // distinct status from Cancelled per BRD §9.4/§10.1 ("Cancelled, Not Traded/Skipped and
    // Tracking Stopped remain distinct backend statuses"). No reason list is specified for this
    // one in the BRD (unlike Cancel/Close), so no reasonCode field - pre-entry only, same as
    // Cancel, so (like EQ_CANCEL) it carries no price - BRD's "do not show artificial entry
    // prices or P&L" for never-triggered trades applies here too.
    else if (c === '[EQ_NOTTRADED]') { r.type='not_traded'; }
    // Codex Round 1 (Step 26) finding: entryMode accepted any non-colon text. Every display
    // site already wraps it in sanitizeHtml() before use (confirmed directly in uat.html), so
    // this was not independently reproducible as XSS, but allowlisting to the 5 real entry
    // modes is still a worthwhile tightening - matches EQ_HOLDTYPE's own existing
    // (Intraday|Overnight) allowlist pattern immediately above, rather than being the one
    // Equity/Cash marker that accepts free text for a field that only ever has 5 valid values.
    else if ((m = c.match(/^\[EQ_EDIT_ENTRY:(Above|Below|Crosses Above|Crosses Below|Candle-based|Closes Above|Closes Below):(\d+(?:\.\d+)?):([^\]]*)\]$/))) { r.type='edit_entry'; r.entryMode=m[1]; r.price=parseFloat(m[2]); r.candleTimeframe=m[3]||null; }
    return r;
  }

  function getMainContent(c) { return (c||'').replace(/\[WHY\][\s\S]*?\[\/WHY\]/gi,'').trim(); }

  function getFreeUnlockedFields(replies, postSentAt) {
    const u = { callPut:false, entry:false, expiry:false, cmp:false, sl:false, all:false };
    let cumExit = 0;
    for (const r of (replies||[])) {
        const c = r.content||'';
        if (c.includes('[T2S_UNLOCK]')) { u.all=true; return u; }
        const p = parseFollowUpContent(c);
        if (p.isFullExit) { u.callPut=true; u.entry=true; u.expiry=true; u.cmp=true; u.sl=true; }
        if (p.exitPct && (p.price || (p.cmp && p.cmp < 10000))) {
            cumExit = Math.min(100, cumExit + p.exitPct);
            if (cumExit >= 50) { u.callPut=true; u.entry=true; u.expiry=true; u.cmp=true; }
        }
        if (p.slRevised) u.sl=true;
    }
    if (u.sl) { u.callPut=true; u.entry=true; u.expiry=true; u.cmp=true; }
    if (postSentAt && !u.all) {
        const tz = { timeZone: 'Asia/Kolkata' };
        const nowIST = new Date(new Date().toLocaleString('en-US', tz));
        const nowMins = nowIST.getHours()*60 + nowIST.getMinutes();
        const postIST = new Date(new Date(postSentAt).toLocaleString('en-US', tz));
        const isSameDay = postIST.toDateString() === nowIST.toDateString();
        const postMins = postIST.getHours()*60 + postIST.getMinutes();
        if (isSameDay && postMins < 14*60+45 && nowMins >= 14*60+45) u.all = true;
    }
    return u;
  }

  // Splices out a list of [start,end] spans from `text`, replacing each with a fixed
  // placeholder. Applies from the END backward so earlier spans' indices stay valid as
  // later ones are replaced (replacing a span changes the string length).
  function _maskSpans(text, spans) {
    const valid = spans.filter(s => s && s[0] != null && s[1] > s[0]).sort((a,b) => b[0]-a[0]);
    let out = text;
    for (const [start, end] of valid) out = out.slice(0, start) + '•••' + out.slice(end);
    return out;
  }

  // ── PARENT POST REDACTION (new, server-side use only) ──
  // callPut/entry/sl/expiry are the fields buildTradeAlertCard() actually gates on the
  // PARENT post for a locked free viewer (instrument, strike, action are always shown —
  // confirmed unconditional in the card template). Masks only the exact character span
  // extractTradeAlertFields() matched for each locked field — never a value re-search.
  function redactPostContent(content, unlocked) {
    if (!content) return content;
    const f = extractTradeAlertFields(content);
    const spans = [];
    if (!unlocked.callPut) spans.push(f._optTypeSpan);
    if (!unlocked.entry) spans.push(f._entrySpan);
    if (!unlocked.sl) spans.push(f._slSpan);
    if (!unlocked.expiry) spans.push(f._expirySpan);
    return _maskSpans(content, spans);
  }

  // NOTE: reply content is intentionally NOT surgically redacted (an earlier draft of this
  // file did this and was removed). Confirmed by reading the actual render path
  // (uat.html:4060-4064, 4112-4122): the client already shows a reply's raw content VERBATIM
  // to a free viewer once it passes two existing filters — not a [T2S_UNLOCK] marker, and
  // not itself individually marked audience='paid_only'. That per-reply audience flag is an
  // existing ADMIN-CONTROLLED choice (the admin decides whether a given update is safe to
  // reveal immediately or should stay paid-only), not a client-side display gate tied to
  // getFreeUnlockedFields. So there is no gap between what the UI shows and what the network
  // already sends for replies today — the only thing the gatekeeper needs to enforce for
  // replies is the SAME binary audience==='paid_only' drop already used for Part A (general/
  // market_update posts), not a numeric mask. See redactPostContent for the one real gap
  // (the PARENT trade_alert post's own extracted summary fields, which DO have a getFreeUnlockedFields-driven
  // display gate the network response doesn't currently respect).

  // checkpoint admin_placement_correction (2026-12-29): moved here, verbatim, from UAT/uat.html
  // (where they were built across Step 25 Slices 1-3 and Step 26) so UAT/admin_uat.html can use
  // the exact same state/P&L/timeline logic rather than a second, drifting copy — this module
  // is already loaded by both pages. No behavior changed in the move; only a local _escHtml
  // helper was added (getEquityTimeline used the caller's own sanitizeHtml(), which this module
  // cannot assume exists in every page that loads it).
  function _escHtml(str) {
    return String(str == null ? '' : str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  function getEquityTradeState(replies) {
    const sorted = [...(replies||[])].reverse(); // oldest first
    let state = 'Pending', cumExit = 0, currentSL = null, lastPrice = null, holding = null, actualEntry = null;
    let editedEntryMode = null, editedEntry = null, editedCandleTimeframe = null;
    for (const r of sorted) {
        const p = parseEquityFollowUp(r.content || '');
        if (p.type === 'triggered') { state = 'Active'; lastPrice = p.price; actualEntry = p.price; }
        else if (p.type === 'sl_revised') { currentSL = p.price; }
        else if (p.type === 'exit') {
            const pct = Math.min(p.exitPct || 0, 100 - cumExit);
            if (pct > 0) { cumExit += pct; lastPrice = p.price; }
            if (cumExit >= 100 && state !== 'Cancelled') { state = 'Closed'; break; }
        }
        else if (p.type === 'holdtype') { holding = p.holding; }
        else if (p.type === 'cancelled') { state = 'Cancelled'; }
        else if (p.type === 'closed') { state = 'Closed'; if (p.price != null) lastPrice = p.price; }
        else if (p.type === 'cmp_update') { lastPrice = p.price; }
        else if (p.type === 'not_traded') { state = 'Not Traded'; }
        else if (p.type === 'edit_entry' && state === 'Pending') { editedEntryMode = p.entryMode; editedEntry = p.price; editedCandleTimeframe = p.candleTimeframe; }
    }
    return { state, cumExit, currentSL, lastPrice, holding, actualEntry, editedEntryMode, editedEntry, editedCandleTimeframe };
  }

  function getEquityCurrentEntryFields(f, state) {
    return {
        entryMode: state.editedEntryMode != null ? state.editedEntryMode : f.entryMode,
        entry: state.editedEntry != null ? state.editedEntry : f.entry,
        candleTimeframe: state.editedCandleTimeframe != null ? state.editedCandleTimeframe : f.candleTimeframe
    };
  }

  function getEquityWeightedExitPrice(replies) {
    const sorted = [...(replies||[])].reverse(); // oldest first
    let totalPct = 0, weightedSum = 0;
    for (const r of sorted) {
        const p = parseEquityFollowUp(r.content || '');
        if (p.type !== 'exit' || !(p.exitPct > 0) || !(p.price > 0)) continue;
        const pct = Math.min(p.exitPct, 100 - totalPct); // BRD §6.5: cumulative exits cannot exceed 100%
        if (pct <= 0) continue;
        weightedSum += p.price * pct;
        totalPct += pct;
        if (totalPct >= 100) break;
    }
    return { price: totalPct > 0 ? Math.round(weightedSum / totalPct * 100) / 100 : null, totalPct };
  }

  function getEquityEffectivePrice(state, weightedExit) {
    if (weightedExit.totalPct >= 100) return weightedExit.price;
    if (weightedExit.totalPct > 0) {
        if (state.lastPrice == null) return null;
        const remainderPct = 100 - weightedExit.totalPct;
        const blended = (weightedExit.price * weightedExit.totalPct + state.lastPrice * remainderPct) / 100;
        return Math.round(blended * 100) / 100;
    }
    return state.lastPrice;
  }

  const EQUITY_PNL_BASELINE_QTY = 200;
  function getEquityPnl(f, state, weightedExit) {
    if (state.actualEntry == null) return null;
    const refPrice = getEquityEffectivePrice(state, weightedExit);
    if (refPrice == null) return null;
    const dirMult = f.action === 'SELL' ? -1 : 1;
    const pnlPts = Math.round((refPrice - state.actualEntry) * dirMult * 100) / 100;
    const pnlRs = Math.round(pnlPts * EQUITY_PNL_BASELINE_QTY);
    const pnlPct = state.actualEntry ? Math.round((pnlPts / state.actualEntry) * 1000) / 10 : 0;
    return { pnlPts, pnlRs, pnlPct, isFinal: state.state === 'Closed' };
  }

  // checkpoint equitycash_candle_condition_persistence (2026-12-29): single canonical
  // "is this entry mode some form of candle-based condition" check, so admin_uat.html's create
  // form and Manage/Edit-Entry panel (and anything else that needs it) never diverge on which
  // strings count — recognizes the legacy generic value and both new distinct directional ones.
  function isEquityCandleEntryMode(entryMode) {
    return entryMode === 'Candle-based' || entryMode === 'Closes Above' || entryMode === 'Closes Below';
  }

  function getEquityTargetsAchieved(f, replies) {
    const dirMult = f.action === 'SELL' ? -1 : 1;
    const exitPrices = [];
    [...(replies || [])].reverse().forEach(r => {
        const p = parseEquityFollowUp(r.content || '');
        if (p.type === 'exit' && p.price > 0) exitPrices.push(p.price);
    });
    const achieved = {};
    Object.entries(f.targets || {}).forEach(([k, tgt]) => {
        achieved[k] = exitPrices.some(price => (price - tgt) * dirMult >= 0);
    });
    return achieved;
  }

  function getEquityTimeline(post, f, replies) {
    const events = [{ label: 'Trade Published', detail: `${f.action || ''} ${_escHtml(f.stock || '')} · ${_escHtml(f.entryMode || '')} ₹${f.entry ?? '—'}`, time: post.sent_at || post.created_at }];
    let runningMode = f.entryMode, runningEntry = f.entry, runningCandleTf = f.candleTimeframe, hasTriggered = false;
    [...(replies || [])].reverse().forEach(r => {
        const p = parseEquityFollowUp(r.content || '');
        const time = r.sent_at || r.created_at;
        if (p.type === 'triggered') { events.push({ label: 'Entry Triggered', detail: `at ₹${p.price}`, time }); hasTriggered = true; }
        else if (p.type === 'sl_revised') events.push({ label: 'Stop Loss Revised', detail: `to ₹${p.price}`, time });
        else if (p.type === 'exit') events.push({ label: 'Exit Recorded', detail: `${p.exitPct}% at ₹${p.price}${p.exitLabel ? ' — ' + _escHtml(p.exitLabel) : ''}`, time });
        else if (p.type === 'holdtype') events.push({ label: 'Holding Type Changed', detail: `to ${_escHtml(p.holding)}`, time });
        else if (p.type === 'cancelled') events.push({ label: 'Trade Cancelled', detail: _escHtml(p.reasonCode || ''), time });
        else if (p.type === 'closed') events.push({ label: 'Trade Closed', detail: `${_escHtml(p.reasonCode || '')} · final ₹${p.price}`, time });
        else if (p.type === 'not_traded') events.push({ label: 'Marked Not Traded / Skipped', detail: '', time });
        else if (p.type === 'edit_entry' && !hasTriggered) {
            const tfChanged = p.candleTimeframe !== runningCandleTf;
            events.push({ label: 'Entry Details Revised', detail: `${_escHtml(runningMode || '—')} ₹${runningEntry ?? '—'}${tfChanged ? ' (' + _escHtml(runningCandleTf || 'no timeframe') + ')' : ''} → ${_escHtml(p.entryMode || '—')} ₹${p.price}${tfChanged ? ' (' + _escHtml(p.candleTimeframe || 'no timeframe') + ')' : ''}`, time });
            runningMode = p.entryMode; runningEntry = p.price; runningCandleTf = p.candleTimeframe;
        }
        // cmp_update intentionally excluded — display-only, not a business event
    });
    return events;
  }

  return {
    parseFollowUpContent,
    extractTradeAlertFields,
    getFreeUnlockedFields,
    getMainContent,
    redactPostContent,
    isEquityTradePost,
    extractEquityTradeFields,
    parseEquityFollowUp,
    getEquityTradeState,
    getEquityCurrentEntryFields,
    getEquityWeightedExitPrice,
    getEquityEffectivePrice,
    getEquityPnl,
    getEquityTargetsAchieved,
    isEquityCandleEntryMode,
    getEquityTimeline,
    EQUITY_PNL_BASELINE_QTY
  };
});

// ── AUTO-UPDATE DETECTION (checkpoint version_check_autoupdate, 2026-11-07) ──────────────
// Browser-only, self-starting: any page just needs <script src="trade_unlock_shared.js">,
// nothing else. Checks this page's own ETag/Last-Modified periodically; if it changes (a new
// version was deployed), shows a banner with a manual "Refresh now" button — never
// auto-reloads on its own, so no one mid-PIN-entry or mid-typing is ever unexpectedly
// interrupted. Guarded so Node's require() (server.js) never executes this block.
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  (function () {
    let _t2sVersionBaseline = null;
    let _t2sUpdateDetected = false;
    async function _t2sCheckForUpdate() {
      if (_t2sUpdateDetected) return; // already showing the banner — stop polling
      try {
        const res = await fetch(location.pathname, { method: 'HEAD', cache: 'no-store' });
        const tag = res.headers.get('etag') || res.headers.get('last-modified');
        if (!tag) return; // headers unavailable for some reason — fail silent, never block the app
        if (_t2sVersionBaseline === null) { _t2sVersionBaseline = tag; return; } // first check — just record baseline
        if (tag !== _t2sVersionBaseline) { _t2sUpdateDetected = true; _t2sShowUpdateBanner(); }
      } catch (e) { /* network hiccup — fail silent, try again next scheduled check */ }
    }
    function _t2sShowUpdateBanner() {
      if (document.getElementById('t2s-update-banner')) return;
      const b = document.createElement('div');
      b.id = 't2s-update-banner';
      b.style.cssText = 'position:fixed;bottom:0;left:0;right:0;z-index:99999;background:#4a2a78;color:#fff;padding:12px 16px;text-align:center;font-family:inherit;font-size:0.85rem;font-weight:600;';
      b.innerHTML = 'A new version is available. <button onclick="location.reload()" style="margin-left:10px;padding:6px 14px;border:none;border-radius:8px;background:#fff;color:#4a2a78;font-weight:700;cursor:pointer;">Refresh now</button>';
      document.body.appendChild(b);
    }
    setTimeout(_t2sCheckForUpdate, 3000);
    setInterval(_t2sCheckForUpdate, 600000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) _t2sCheckForUpdate(); });
  })();
}
