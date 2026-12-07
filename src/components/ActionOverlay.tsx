import {
  AlarmClock,
  Calendar,
  CloudSun,
  ExternalLink,
  Mail,
  MessageCircle,
  Navigation,
  Phone,
  Search,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import type { ContactItem, DeviceActionCard } from '../types/aaiyra';

interface ActionOverlayProps {
  cards: DeviceActionCard[];
  onDismiss: (id: string) => void;
  onConfirmCall: (cardId: string, contact: { name: string; phone: string }) => void;
  onSelectAmbiguousContact: (cardId: string, contact: ContactItem) => void;
}

export function ActionOverlay({
  cards,
  onDismiss,
  onConfirmCall,
  onSelectAmbiguousContact,
}: ActionOverlayProps) {
  if (cards.length === 0) return null;

  return (
    <div
      className="w-full max-w-md flex flex-col gap-3 pointer-events-auto"
      aria-live="polite"
    >
      {cards.map((card) => (
        <div
          key={card.id}
          className="rounded-2xl bg-[#0d1020]/85 backdrop-blur-xl border border-white/10 p-4 shadow-[0_16px_50px_rgba(0,0,0,0.55)] text-slate-100 transition-all duration-200"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-violet-500/15 border border-violet-400/20 flex items-center justify-center shrink-0 text-cyan-300">
                {card.type === 'open_app' && <Smartphone className="w-5 h-5" />}
                {card.type === 'call_contact' && <Phone className="w-5 h-5" />}
                {card.type === 'whatsapp_message' && <MessageCircle className="w-5 h-5" />}
                {card.type === 'send_gmail' && <Mail className="w-5 h-5" />}
                {card.type === 'navigation' && <Navigation className="w-5 h-5" />}
                {card.type === 'weather' && <CloudSun className="w-5 h-5" />}
                {card.type === 'alarm' && <AlarmClock className="w-5 h-5" />}
                {card.type === 'calendar_event' && <Calendar className="w-5 h-5" />}
                {card.type === 'web_search' && <Search className="w-5 h-5" />}
                {card.type === 'system_info' && <Sparkles className="w-5 h-5" />}
              </div>

              <div className="min-w-0 flex-1">
                {card.type === 'open_app' && (
                  <>
                    <h3 className="text-sm font-semibold text-white truncate">
                      {card.installed ? `Open ${card.appName}` : `${card.appName} Not Available`}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5 truncate">
                      {card.installed ? card.packageName : 'Not found in supported apps'}
                    </p>
                    {card.installed && card.url && (
                      <a
                        href={card.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-xs font-medium text-white transition-colors whitespace-nowrap"
                      >
                        Launch {card.appName}
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </>
                )}

                {card.type === 'call_contact' && (
                  <>
                    <h3 className="text-sm font-semibold text-white">
                      {card.ambiguousMatches
                        ? `Which "${card.contactName}" should I call?`
                        : card.confirmed
                          ? `Ready to Call ${card.contactName}`
                          : `Confirm Call to ${card.contactName}`}
                    </h3>

                    {card.ambiguousMatches ? (
                      <div className="mt-2.5 flex flex-col gap-2">
                        {card.ambiguousMatches.map((match) => (
                          <button
                            key={match.id}
                            type="button"
                            onClick={() => onSelectAmbiguousContact(card.id, match)}
                            className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-left flex items-center justify-between gap-2 transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-white truncate">
                                {match.name}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {[match.relation, match.phone].filter(Boolean).join(' · ')}
                              </div>
                            </div>
                            <span className="text-xs text-cyan-300 whitespace-nowrap shrink-0">
                              Select
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <>
                        <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                          {[card.relation, card.phone].filter(Boolean).join(' · ')}
                        </p>
                        <div className="mt-3 flex items-center gap-2">
                          {card.phone && !card.confirmed ? (
                            <button
                              type="button"
                              onClick={() =>
                                onConfirmCall(card.id, {
                                  name: card.contactName,
                                  phone: card.phone!,
                                })
                              }
                              className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-600 hover:from-violet-500 hover:to-cyan-500 text-xs font-medium text-white whitespace-nowrap transition-colors"
                            >
                              Confirm & Dial
                            </button>
                          ) : card.phone ? (
                            <a
                              href={`tel:${card.phone}`}
                              className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white whitespace-nowrap transition-colors"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              Place Call Now
                            </a>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => onDismiss(card.id)}
                            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-slate-300 whitespace-nowrap transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      </>
                    )}
                  </>
                )}

                {card.type === 'whatsapp_message' && (
                  <>
                    <h3 className="text-sm font-semibold text-white">
                      WhatsApp Draft · {card.contactName}
                    </h3>
                    <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                      “{card.message}”
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Review before sending in WhatsApp
                    </p>
                    <a
                      href={card.waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white whitespace-nowrap transition-colors"
                    >
                      Open in WhatsApp
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </>
                )}

                {card.type === 'send_gmail' && (
                  <>
                    <h3 className="text-sm font-semibold text-white">
                      Email Draft · {card.recipientEmail}
                    </h3>
                    <p className="text-xs font-medium text-cyan-200 mt-1 truncate">
                      {card.subject}
                    </p>
                    <p className="text-xs text-slate-300 mt-1 line-clamp-3 leading-relaxed">
                      {card.body}
                    </p>
                    <div className="mt-3 flex items-center gap-2 flex-wrap">
                      <a
                        href={card.gmailUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-xs font-medium text-white whitespace-nowrap transition-colors"
                      >
                        Review in Gmail
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <a
                        href={card.mailtoUrl}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-slate-200 whitespace-nowrap transition-colors"
                      >
                        Mail App
                      </a>
                    </div>
                  </>
                )}

                {card.type === 'navigation' && (
                  <>
                    <h3 className="text-sm font-semibold text-white">
                      Navigate to {card.destination}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">Google Maps Directions</p>
                    <a
                      href={card.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-xs font-medium text-white whitespace-nowrap transition-colors"
                    >
                      Start Navigation
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </>
                )}

                {card.type === 'weather' && (
                  <>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold text-white truncate">
                        {card.weather.location}
                      </h3>
                      <span className="text-xl font-semibold text-cyan-300 font-mono tabular-nums">
                        {card.weather.temperatureC}°C
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1">
                      {card.weather.condition} · Feels like {card.weather.feelsLikeC}°C
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                      Humidity {card.weather.humidity}% · Wind {card.weather.windKmh} km/h
                    </p>
                  </>
                )}

                {card.type === 'alarm' && (
                  <>
                    <h3 className="text-sm font-semibold text-white">Alarm Scheduled</h3>
                    <p className="text-base font-semibold text-cyan-300 font-mono tabular-nums mt-0.5">
                      {card.alarm.time}
                    </p>
                    <p className="text-xs text-slate-400">{card.alarm.label}</p>
                  </>
                )}

                {card.type === 'calendar_event' && (
                  <>
                    <h3 className="text-sm font-semibold text-white">{card.event.title}</h3>
                    <p className="text-xs text-cyan-200 mt-0.5">{card.event.dateTime}</p>
                    {card.event.notes && (
                      <p className="text-xs text-slate-400 mt-1">{card.event.notes}</p>
                    )}
                    <a
                      href={card.calendarUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white whitespace-nowrap transition-colors"
                    >
                      Save to Google Calendar
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </>
                )}

                {card.type === 'web_search' && (
                  <>
                    <h3 className="text-sm font-semibold text-white">Web Search</h3>
                    <p className="text-xs text-slate-300 mt-0.5 truncate">{card.query}</p>
                    <a
                      href={card.searchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white whitespace-nowrap transition-colors"
                    >
                      Open Search Results
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </>
                )}

                {card.type === 'system_info' && (
                  <>
                    <h3 className="text-sm font-semibold text-white">{card.title}</h3>
                    <p className="text-xs text-slate-300 mt-0.5">{card.detail}</p>
                  </>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onDismiss(card.id)}
              aria-label="Dismiss action card"
              className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
