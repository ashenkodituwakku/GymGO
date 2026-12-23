/**
 * "Join this gym" on a gym's card: what signing up costs, where the gym
 * publishes it, and a way to its own sign-up page.
 *
 * GymGO doesn't sell memberships: joining happens with the gym itself, on
 * its site or at its desk. Every price shown carries its source and when it
 * was read; a fee the gym doesn't publish says "not published", never $0.
 */

import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { describeMembership, formatMoney, type GymRecord, type VisitOffer } from '@gymgo/domain';
import { isChainEvidence } from '@gymgo/osm';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { Icon } from './Icon';
import { Fold, PrimaryButton, Txt } from './ui';
import { openPage } from '@/lib/actions';
import { dateLabel } from '@/lib/copy';

/** The membership offers a gym publishes, cheapest per week first. */
export function membershipsOf(record: GymRecord): VisitOffer[] {
  const weekly = (offer: VisitOffer) => describeMembership(offer)?.effectiveWeeklyMinor ?? Number.POSITIVE_INFINITY;
  // Open to everyone first, cheapest first; plans only some can buy (students, FIFO workers) after.
  return record.offers
    .filter((offer) => offer.productType === 'membership')
    .sort((a, b) => Number(Boolean(a.eligibility.onlyFor)) - Number(Boolean(b.eligibility.onlyFor)) || weekly(a) - weekly(b));
}

/**
 * Where to sign up: the page the membership price was read from, else the
 * gym's own site. A franchise's price for every club was read from a page
 * like its terms, not this club's sign-up, so that goes to the gym's site.
 */
export function joinUrl(record: GymRecord): string | null {
  for (const offer of membershipsOf(record)) {
    if (offer.priceBasis || offer.provenance.sources.every(isChainEvidence)) continue;
    const page = offer.provenance.sources.find((source) => source.sourceType === 'operator_website' && source.evidenceRef?.startsWith('http'));
    if (page?.evidenceRef) return page.evidenceRef;
  }
  return record.location.website ?? null;
}

/** "$11.95 per week", or what's known about a fee. */
function feeLine(label: string, minor: number | null, currency: VisitOffer['currency']): string {
  if (minor === null) return `${label}: not published`;
  if (minor === 0) return `No ${label.toLowerCase()}`;
  return `${label}: ${formatMoney(minor, currency)}`;
}

/** "From " or "About " before a franchise's price that this club may not charge exactly. */
function basisWord(offer: VisitOffer): string {
  return offer.priceBasis === 'from' ? 'From ' : offer.priceBasis === 'recommended' ? 'About ' : '';
}

const CHAIN_NOTE = 'Prices published by the chain for all its clubs. Each club sets its own prices, so check with this one before you join.';

/**
 * What to say when the gym's own sources disagree on a price: what the
 * evidence found, where it says ("$18.95 on the home page, $16.95 on the
 * contact page…"), or else that they disagree. Null when none do. (A
 * disagreement with no note of its own used to show no warning at all.)
 */
function conflictOf(offers: VisitOffer[]): { text: string; found: boolean } | null {
  const disputed = offers.find((offer) => offer.provenance.status === 'conflicting');
  if (!disputed) return null;
  const note = disputed.provenance.conflictNote?.trim();
  if (note) return { text: note, found: true };
  const text = offers.length > 1
    ? 'The gym’s pages disagree on these prices. Check with the gym before you join.'
    : 'The gym’s pages disagree on this price. Check with the gym before you join.';
  return { text, found: false };
}

/** A caution about the prices above it: where they came from, or that the gym's pages disagree. */
function PriceNote({ text }: { text: string }) {
  return (
    <View style={styles.note}>
      <Icon name="info" size={14} color={color.maybeInk} />
      <Txt variant="footnote" color={color.maybeInk} style={styles.flex}>
        {text}
      </Txt>
    </View>
  );
}

/** Plans shown before "Fees and terms" is opened; more than this are counted. */
const PLANS_SHOWN = 4;

/**
 * What joining costs, on a gym's card: each plan the gym publishes on a line
 * of its own, cheapest first, with the way to sign up. The fees, terms and
 * where each price was read open underneath. Nothing when the gym publishes
 * no price (Join this gym, among the details, says so).
 */
export function Membership({ record }: { record: GymRecord }) {
  const [open, setOpen] = useState(false);
  const priced = membershipsOf(record).filter((offer) => offer.baseAmountMinor !== null);
  if (priced.length === 0) return null;
  const url = record.location.isDemoData ? null : joinUrl(record);
  const conflict = conflictOf(priced);
  const more = priced.length - PLANS_SHOWN;
  // The oldest of them: no price here was read before this.
  const read = priced.flatMap((offer) => offer.provenance.sources.map((source) => source.checkedAt)).sort()[0] ?? null;
  return (
    // A named group in a browser: "summary" came out there as a region with no name, which says nothing.
    <View style={styles.banner} role="group" aria-label="Membership prices">
      <Txt variant="headline" accessibilityRole="header" level={2}>
        Membership
      </Txt>
      {open ? (
        <Plans offers={membershipsOf(record)} conflict={conflict} />
      ) : (
        <>
          <View>
            {priced.slice(0, PLANS_SHOWN).map((offer, index) => {
              const view = describeMembership(offer);
              const price = `${basisWord(offer)}${formatMoney(offer.baseAmountMinor!, offer.currency)}`;
              const only = offer.eligibility.onlyFor ? `${offer.eligibility.onlyFor} only` : null;
              return (
                <View key={offer.id} style={[styles.line, index > 0 && styles.lineNext]} accessible accessibilityLabel={`${offer.label}: ${price} ${view?.billingLabel ?? ''}${only ? `, ${only}` : ''}`}>
                  <View style={styles.flex}>
                    <Txt variant="subhead">{offer.label}</Txt>
                    {only && (
                      <Txt variant="caption" color={color.maybeInk}>
                        {only}
                      </Txt>
                    )}
                  </View>
                  <View style={styles.linePrice}>
                    <Txt variant="headline">{price}</Txt>
                    {view && (
                      <Txt variant="caption" color={color.labelSecondary}>
                        {view.billingLabel}
                      </Txt>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
          {conflict && <PriceNote text="The gym’s own pages disagree on these prices. Check before you join." />}
          {priced.some((offer) => offer.priceBasis) && <PriceNote text="Set by the chain. This club’s own prices may differ." />}
        </>
      )}
      <View style={styles.actions}>
        <View style={styles.slot}>
          <PrimaryButton label={open ? 'Show less' : more > 0 ? `All ${priced.length} plans and terms` : 'Fees and terms'} tone="quiet" onPress={() => setOpen(!open)} />
        </View>
        {url && (
          <View style={styles.slot}>
            <PrimaryButton label="Sign up" icon="external" tone="quiet" onPress={() => openPage(url)} />
          </View>
        )}
      </View>
      <Txt variant="caption" color={color.labelSecondary}>
        {[read && `Prices read ${dateLabel(read, { day: 'numeric', month: 'short', year: 'numeric' })}.`, url && 'You sign up with the gym, so check there first.'].filter(Boolean).join(' ')}
      </Txt>
    </View>
  );
}

/**
 * What joining costs, in a line ("From A$19.99 per week", "About A$24.95 per
 * week"), or null when the gym publishes no price. The "from" price is one
 * anyone can buy: a plan only for students or FIFO workers isn't it. Used
 * by Join this gym and by Compare, so the two always agree.
 */
export function membershipLine(record: GymRecord): string | null {
  const memberships = membershipsOf(record).filter((offer) => offer.baseAmountMinor !== null);
  const open = memberships.filter((offer) => !offer.eligibility.onlyFor);
  const cheapest = open[0] ?? memberships[0];
  const view = cheapest ? describeMembership(cheapest) : null;
  if (!cheapest || !view) return null;
  const word = open.length > 1 || cheapest.priceBasis === 'from' ? 'From ' : basisWord(cheapest);
  const only = cheapest.eligibility.onlyFor ? ` (${cheapest.eligibility.onlyFor.toLowerCase()} only)` : '';
  return `${word}${formatMoney(cheapest.baseAmountMinor!, cheapest.currency)} ${view.billingLabel}${only}`;
}

/** Each plan in full: what it includes, its fees and terms, and where and when it was read. */
function Plans({ offers: memberships, conflict }: { offers: VisitOffer[]; conflict: ReturnType<typeof conflictOf> }) {
  return (
    <View style={styles.plans}>
      {conflict && (
        <Txt variant="footnote" color={color.maybeInk}>
          {conflict.found ? `Sources disagree: ${conflict.text}` : conflict.text}
        </Txt>
      )}
      {memberships.some((offer) => offer.priceBasis) && (
        <Txt variant="footnote" color={color.maybeInk}>
          {CHAIN_NOTE}
        </Txt>
      )}
      {memberships.map((offer) => {
        const view = describeMembership(offer);
        const terms = offer.membershipTerms;
        const source = offer.provenance.sources[0];
        return (
          <View key={offer.id} style={styles.plan}>
            <View style={styles.planHead}>
              <View style={styles.flex}>
                <Txt variant="headline">{offer.label}</Txt>
                {!!offer.eligibility.onlyFor && (
                  <Txt variant="footnote" color={color.maybeInk} style={face('semibold')}>
                    {`${offer.eligibility.onlyFor} only`}
                  </Txt>
                )}
                {offer.inclusions.some((item) => item !== offer.label) && (
                  <Txt variant="footnote" color={color.labelSecondary}>
                    {offer.inclusions.filter((item) => item !== offer.label).join(' · ')}
                  </Txt>
                )}
              </View>
              <View style={styles.price}>
                <Txt variant="figure">{offer.baseAmountMinor === null ? 'Ask' : `${basisWord(offer)}${formatMoney(offer.baseAmountMinor, offer.currency)}`}</Txt>
                {view && (
                  <Txt variant="caption" color={color.labelSecondary}>
                    {view.billingLabel}
                  </Txt>
                )}
              </View>
            </View>
            {terms && view && (
              <View style={styles.terms}>
                <Txt variant="footnote" color={color.labelSecondary}>
                  {feeLine('Joining fee', terms.joiningFeeMinor, offer.currency)} · {feeLine('Card fee', terms.accessCardFeeMinor, offer.currency)}
                </Txt>
                <Txt variant="footnote" color={color.labelSecondary}>
                  {view.minimumTermLabel} · {view.cancellationLabel}
                </Txt>
                {terms.notes.map((note) => (
                  <Txt key={note} variant="footnote" color={color.labelSecondary}>
                    {note}
                  </Txt>
                ))}
              </View>
            )}
            {source && (
              <Txt variant="caption" color={color.labelSecondary}>
                {source.label} · read {new Date(source.checkedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
              </Txt>
            )}
          </View>
        );
      })}
    </View>
  );
}

/** Among the details, for a gym that publishes no membership price: that it doesn't, and who to ask. */
export function JoinGym({ record }: { record: GymRecord }) {
  const memberships = membershipsOf(record);
  // With prices, Membership (above) says it all.
  if (memberships.some((offer) => offer.baseAmountMinor !== null)) return null;
  const url = record.location.isDemoData ? null : joinUrl(record);
  const phone = record.location.isDemoData ? null : record.location.phone;
  const summary = membershipLine(record) ?? 'Membership prices not published';

  const conflict = conflictOf(memberships);
  return (
    <Fold icon="cards" title="Join this gym" summary={summary}>
      <Plans offers={memberships} conflict={conflict} />
      {memberships.length === 0 && (
        <Txt variant="subhead" color={color.labelSecondary}>
          This gym doesn’t publish its membership prices. {url ? 'Its website may say more.' : phone ? 'Ask when you call.' : ''}
        </Txt>
      )}
      {url ? (
        <PrimaryButton
          label={memberships.length ? 'Sign up on their website' : 'Ask about joining on their website'}
          icon="website"
          tone={memberships.length ? 'brand' : 'quiet'}
          onPress={() => openPage(url)}
        />
      ) : phone ? (
        <PrimaryButton label="Call to ask about joining" icon="call" tone="quiet" onPress={() => void Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`).catch(() => undefined)} />
      ) : null}
      {(url || phone) && (
        <Txt variant="caption" color={color.labelSecondary}>
          You sign up directly with the gym. GymGO doesn’t take payment or share your details. Prices can change, so check before you sign.
        </Txt>
      )}
    </Fold>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    flex: { flex: 1 },
    // On the sheet's glass, as the place card's other cards are.
    banner: { gap: space[3], padding: space[4], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.cardGlass, ...shadow.plate },
    line: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[2] },
    lineNext: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
    linePrice: { alignItems: 'flex-end' },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    // Side by side where both fit, one above the other where they don't.
    slot: { flexGrow: 1, flexBasis: 130 },
    plans: { gap: space[3] },
    note: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2] },
    plan: { gap: space[1], paddingBottom: space[3], marginBottom: space[1], borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.separator },
    planHead: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3] },
    price: { alignItems: 'flex-end' },
    terms: { gap: 2 },
  }),
);
