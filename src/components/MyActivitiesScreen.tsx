import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  BookOpen,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  Edit3,
  FileText,
  Mic,
  Package,
  Plus,
  RotateCcw,
  Scissors,
  Search,
  Shirt,
  ShoppingBag,
  Sparkles,
  Stethoscope,
  Trash2,
  Volume2,
  Wrench,
  Car,
  X,
} from 'lucide-react';
import type {
  ActivityBucket,
  ActivityCategory,
  ActivityLifecycleStatus,
  ActivityRecord,
  ActivityReminderRecord,
  LanguageCode,
} from '../types/vaani';
import {
  ACTIVITY_CATEGORIES,
  computeActivityBucket,
  extractActivityFromSingleMessage,
  formatActivityDateHuman,
  partitionActivitiesByBucket,
} from '../services/activityEngine';
import { getLocalTodayIso } from '../services/autopayRechargeParser';
import { speakText, stopSpeaking } from '../services/voiceService';

interface MyActivitiesScreenProps {
  activities: ActivityRecord[];
  reminders: ActivityReminderRecord[];
  language: LanguageCode;
  speechRate: number;
  onSaveActivity: (activity: ActivityRecord, isEdit: boolean) => void;
  onToggleComplete: (activity: ActivityRecord) => void;
  onDeleteActivity: (activity: ActivityRecord) => void;
  onDismissReminder: (reminder: ActivityReminderRecord) => void;
  onAskVoiceQuestion: (question: string) => void;
  onOpenSourceMessage?: (sourceMessageId: string, sourceChannel: string) => void;
}

const BUCKET_META: Array<{
  id: ActivityBucket;
  title: string;
  subtitle: string;
  headerBg: string;
  headerText: string;
  countBg: string;
  emptyText: string;
}> = [
  {
    id: 'overdue',
    title: 'Overdue',
    subtitle: 'Past scheduled or collection deadline',
    headerBg: 'bg-rose-50 border-rose-200',
    headerText: 'text-rose-900',
    countBg: 'bg-rose-700 text-white',
    emptyText: 'No overdue activities right now.',
  },
  {
    id: 'today',
    title: 'Today',
    subtitle: 'Scheduled or due today',
    headerBg: 'bg-amber-50 border-amber-200',
    headerText: 'text-amber-950',
    countBg: 'bg-amber-700 text-white',
    emptyText: 'Nothing scheduled specifically for today.',
  },
  {
    id: 'upcoming',
    title: 'Upcoming',
    subtitle: 'Scheduled for tomorrow and coming days',
    headerBg: 'bg-teal-50 border-teal-200',
    headerText: 'text-teal-950',
    countBg: 'bg-teal-700 text-white',
    emptyText: 'No upcoming activities match your filter.',
  },
  {
    id: 'completed',
    title: 'Completed',
    subtitle: 'Finished collections, visits, and tasks',
    headerBg: 'bg-slate-100 border-slate-200',
    headerText: 'text-slate-900',
    countBg: 'bg-slate-700 text-white',
    emptyText: 'No completed activities yet.',
  },
];

function getCategoryIcon(category: ActivityCategory) {
  switch (category) {
    case 'Laundry and Dry Cleaning':
      return <Shirt className="w-5 h-5 text-sky-700" />;
    case 'Repairs and Maintenance':
      return <Wrench className="w-5 h-5 text-amber-700" />;
    case 'Medical Appointments':
      return <Stethoscope className="w-5 h-5 text-rose-700" />;
    case 'Vehicle Servicing':
      return <Car className="w-5 h-5 text-indigo-700" />;
    case 'Courier and Parcel Collection':
      return <Package className="w-5 h-5 text-teal-700" />;
    case 'Document Collection':
      return <FileText className="w-5 h-5 text-violet-700" />;
    case 'Shopping and Orders':
      return <ShoppingBag className="w-5 h-5 text-emerald-700" />;
    case 'Salon and Personal Services':
      return <Scissors className="w-5 h-5 text-pink-700" />;
    case 'Library and Book Returns':
      return <BookOpen className="w-5 h-5 text-orange-700" />;
    default:
      return <ClipboardList className="w-5 h-5 text-slate-700" />;
  }
}

function getStatusBadge(status: ActivityLifecycleStatus, bucket: ActivityBucket) {
  if (status === 'completed') {
    return {
      label: 'Completed',
      classes: 'bg-emerald-50 text-emerald-900 border-emerald-200',
    };
  }
  if (bucket === 'overdue') {
    return {
      label: 'Overdue',
      classes: 'bg-rose-50 text-rose-900 border-rose-200',
    };
  }
  if (status === 'ready') {
    return {
      label: 'Ready to Collect',
      classes: 'bg-teal-50 text-teal-900 border-teal-200',
    };
  }
  if (status === 'scheduled') {
    return {
      label: 'Scheduled',
      classes: 'bg-sky-50 text-sky-900 border-sky-200',
    };
  }
  return {
    label: 'Pending',
    classes: 'bg-amber-50 text-amber-900 border-amber-200',
  };
}

function getReminderBadgeLabel(type: ActivityReminderRecord['reminderType']): {
  label: string;
  classes: string;
} {
  switch (type) {
    case 'overdue':
      return {
        label: 'Overdue Notification',
        classes: 'bg-rose-100 text-rose-900 border-rose-200',
      };
    case 'due_date':
      return {
        label: 'Due Date Reminder',
        classes: 'bg-amber-100 text-amber-950 border-amber-200',
      };
    case 'same_day':
      return {
        label: 'Same-Day Reminder',
        classes: 'bg-sky-100 text-sky-900 border-sky-200',
      };
    default:
      return {
        label: 'Advance Reminder',
        classes: 'bg-teal-100 text-teal-900 border-teal-200',
      };
  }
}

interface ActivityFormState {
  title: string;
  category: ActivityCategory;
  serviceProvider: string;
  scheduledDateIso: string;
  scheduledTimeLabel: string;
  deadlineIso: string;
  requiredAction: string;
  status: ActivityLifecycleStatus;
  notes: string;
}

function createInitialFormState(
  todayIso: string,
  editing?: ActivityRecord | null
): ActivityFormState {
  if (editing) {
    return {
      title: editing.title,
      category: editing.category,
      serviceProvider: editing.serviceProvider,
      scheduledDateIso: editing.scheduledDateIso ?? '',
      scheduledTimeLabel: editing.scheduledTimeLabel ?? '',
      deadlineIso: editing.deadlineIso ?? '',
      requiredAction: editing.requiredAction,
      status: editing.status,
      notes: editing.notes ?? '',
    };
  }
  return {
    title: '',
    category: 'Other Activities',
    serviceProvider: '',
    scheduledDateIso: todayIso,
    scheduledTimeLabel: '',
    deadlineIso: todayIso,
    requiredAction: '',
    status: 'pending',
    notes: '',
  };
}

export const MyActivitiesScreen: React.FC<MyActivitiesScreenProps> = ({
  activities,
  reminders,
  language,
  speechRate,
  onSaveActivity,
  onToggleComplete,
  onDeleteActivity,
  onDismissReminder,
  onAskVoiceQuestion,
  onOpenSourceMessage,
}) => {
  const todayIso = useMemo(() => getLocalTodayIso(), []);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | ActivityCategory>('All');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'real' | 'demo'>('all');
  const [bucketFilter, setBucketFilter] = useState<'all' | ActivityBucket>('all');

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<ActivityRecord | null>(null);
  const [formState, setFormState] = useState<ActivityFormState>(() =>
    createInitialFormState(todayIso, null)
  );
  const [formError, setFormError] = useState<string | null>(null);

  // Quick Paste-Message Detection panel
  const [detectorOpen, setDetectorOpen] = useState(false);
  const [detectSender, setDetectSender] = useState('');
  const [detectBody, setDetectBody] = useState('');
  const [detectFeedback, setDetectFeedback] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const counts = useMemo(() => {
    const allBuckets = partitionActivitiesByBucket(activities, todayIso);
    return {
      today: allBuckets.today.length,
      upcoming: allBuckets.upcoming.length,
      overdue: allBuckets.overdue.length,
      completed: allBuckets.completed.length,
      demoCount: activities.filter((a) => !a.deleted && a.isDemo).length,
      userOrDetectedCount: activities.filter((a) => !a.deleted && !a.isDemo).length,
    };
  }, [activities, todayIso]);

  const filteredActivities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activities.filter((a) => {
      if (a.deleted || a.status === 'cancelled') return false;
      if (selectedCategory !== 'All' && a.category !== selectedCategory) return false;
      if (sourceFilter === 'real' && a.isDemo) return false;
      if (sourceFilter === 'demo' && !a.isDemo) return false;
      if (q) {
        const hay =
          `${a.title} ${a.category} ${a.serviceProvider} ${a.requiredAction} ${a.notes ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activities, searchQuery, selectedCategory, sourceFilter]);

  const partitioned = useMemo(
    () => partitionActivitiesByBucket(filteredActivities, todayIso),
    [filteredActivities, todayIso]
  );

  const visibleBuckets = useMemo(() => {
    const ordered: ActivityBucket[] = ['today', 'upcoming', 'overdue', 'completed'];
    if (bucketFilter !== 'all') {
      return BUCKET_META.filter((m) => m.id === bucketFilter);
    }
    return ordered.map((id) => BUCKET_META.find((m) => m.id === id)!);
  }, [bucketFilter]);

  const openCreateModal = () => {
    setEditingActivity(null);
    setFormState(createInitialFormState(todayIso, null));
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (activity: ActivityRecord) => {
    setEditingActivity(activity);
    setFormState(createInitialFormState(todayIso, activity));
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = formState.title.trim();
    const cleanProvider = formState.serviceProvider.trim();
    const cleanAction = formState.requiredAction.trim();

    if (!cleanTitle) {
      setFormError('Please enter an activity title.');
      return;
    }
    if (!cleanProvider) {
      setFormError('Please enter a service provider or place name.');
      return;
    }
    if (!cleanAction) {
      setFormError('Please describe the required action.');
      return;
    }

    const nowIso = new Date().toISOString();
    const isEdit = Boolean(editingActivity);
    const id = editingActivity?.id ?? `act_manual_${Date.now()}`;
    const record: ActivityRecord = {
      id,
      title: cleanTitle.slice(0, 140),
      category: formState.category,
      serviceProvider: cleanProvider.slice(0, 120),
      createdDateIso: editingActivity?.createdDateIso ?? todayIso,
      scheduledDateIso: formState.scheduledDateIso.trim() || null,
      scheduledTimeLabel: formState.scheduledTimeLabel.trim() || null,
      deadlineIso: formState.deadlineIso.trim() || formState.scheduledDateIso.trim() || null,
      requiredAction: cleanAction.slice(0, 280),
      status: formState.status,
      notes: formState.notes.trim() || null,
      sourceType: editingActivity?.sourceType ?? 'manual',
      sourceChannel: editingActivity?.sourceChannel ?? 'Manual',
      sourceMessageId: editingActivity?.sourceMessageId ?? null,
      sourceMessageTitle: editingActivity?.sourceMessageTitle ?? null,
      sourceFingerprint: editingActivity?.sourceFingerprint ?? id,
      isDemo: editingActivity ? editingActivity.isDemo : false,
      deleted: false,
      completedAt:
        formState.status === 'completed'
          ? editingActivity?.completedAt ?? nowIso
          : null,
      createdAt: editingActivity?.createdAt ?? nowIso,
      updatedAt: nowIso,
    };

    onSaveActivity(record, isEdit);
    setModalOpen(false);
  };

  const handleScanCustomMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const text = detectBody.trim();
    if (!text) {
      setDetectFeedback('Please paste a booking, repair, courier, or appointment message.');
      return;
    }
    const extracted = extractActivityFromSingleMessage(
      {
        id: `manual-scan-${Date.now()}`,
        title: detectSender.trim() ? `${detectSender.trim()} Update` : 'Incoming Message',
        sender: detectSender.trim() || 'Connected Message',
        text,
        dateIso: todayIso,
        channel: 'Manual',
        sourceMessageId: null,
        sourceMessageTitle: null,
        isDemo: false,
      },
      todayIso
    );

    if (!extracted) {
      setDetectFeedback(
        'No actionable activity, appointment, collection, or service task was detected in this text.'
      );
      return;
    }

    const duplicate = activities.some(
      (a) =>
        !a.deleted &&
        (a.id === extracted.id || a.sourceFingerprint === extracted.sourceFingerprint)
    );
    if (duplicate) {
      setDetectFeedback('This activity is already tracked in My Activities (duplicate skipped).');
      return;
    }

    onSaveActivity(extracted, false);
    setDetectSender('');
    setDetectBody('');
    setDetectFeedback(`Added "${extracted.title}" under ${extracted.category}.`);
  };

  const speakActivity = (a: ActivityRecord) => {
    const when = formatActivityDateHuman(a.deadlineIso || a.scheduledDateIso, todayIso);
    const timePart = a.scheduledTimeLabel ? ` at ${a.scheduledTimeLabel}` : '';
    const line = `${a.title}, ${a.serviceProvider}. Category: ${a.category}. Date: ${when}${timePart}. ${a.requiredAction}`;
    speakText(line, language, speechRate);
  };

  return (
    <div className="space-y-5 min-w-0">
      {/* Summary Header Card */}
      <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                My Activities
              </h2>
              {counts.demoCount > 0 && (
                <span className="text-[11px] font-bold uppercase tracking-wide px-2.5 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200">
                  {counts.demoCount} Sample · {counts.userOrDetectedCount} Personal/Detected
                </span>
              )}
            </div>
            <p className="text-sm text-slate-600">
              Centralised tracker for service bookings, appointments, repairs, parcels, returns, and everyday tasks detected from your connected messages.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDetectorOpen((v) => !v)}
              className="min-h-[44px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 text-sm font-bold flex items-center gap-2 transition-colors"
            >
              <Sparkles className="w-4 h-4 text-teal-700" />
              <span>Detect from Message</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              data-testid="add-activity-btn"
              className="min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold flex items-center gap-2 shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Activity</span>
            </button>
          </div>
        </div>

        {/* 4 Status Overview Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {([
            { key: 'today', label: 'Today', count: counts.today, tone: 'bg-amber-50 border-amber-200 text-amber-950' },
            { key: 'upcoming', label: 'Upcoming', count: counts.upcoming, tone: 'bg-teal-50 border-teal-200 text-teal-950' },
            { key: 'overdue', label: 'Overdue', count: counts.overdue, tone: 'bg-rose-50 border-rose-200 text-rose-950' },
            { key: 'completed', label: 'Completed', count: counts.completed, tone: 'bg-slate-100 border-slate-200 text-slate-900' },
          ] as Array<{ key: ActivityBucket; label: string; count: number; tone: string }>).map((tile) => {
            const active = bucketFilter === tile.key;
            return (
              <button
                key={tile.key}
                type="button"
                onClick={() => setBucketFilter((prev) => (prev === tile.key ? 'all' : tile.key))}
                className={`p-3.5 rounded-2xl border text-left transition-all ${tile.tone} ${
                  active ? 'ring-2 ring-teal-700 ring-offset-1' : 'hover:opacity-90'
                }`}
              >
                <p className="text-xs font-bold uppercase tracking-wide opacity-80">
                  {tile.label}
                </p>
                <p className="text-2xl font-extrabold tabular-nums mt-0.5">{tile.count}</p>
              </button>
            );
          })}
        </div>

        {/* Voice Quick-Ask Prompts */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-600 flex items-center gap-1.5 mr-1">
            <Mic className="w-3.5 h-3.5 text-teal-700" />
            Ask by voice:
          </span>
          {[
            'What activities do I have tomorrow?',
            'Is my laundry ready?',
            'What do I need to collect today?',
            'Which activities are overdue?',
          ].map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => onAskVoiceQuestion(prompt)}
              className="min-h-[34px] px-3 py-1 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-xs font-semibold transition-colors"
            >
              “{prompt}”
            </button>
          ))}
        </div>
      </section>

      {/* Optional Message Auto-Detection Tester */}
      {detectorOpen && (
        <section className="p-5 rounded-3xl bg-white border border-teal-200 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Scan Incoming Message for Activities
              </h3>
              <p className="text-xs sm:text-sm text-slate-600">
                Connected Gmail and SMS messages are scanned automatically. Paste any SMS or email update below to test extraction immediately.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDetectorOpen(false)}
              className="w-9 h-9 rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-500"
              aria-label="Close message scanner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleScanCustomMessage} className="space-y-3">
            <input
              type="text"
              value={detectSender}
              onChange={(e) => setDetectSender(e.target.value)}
              placeholder="Sender / Service Provider (e.g., QuickFix Service, Passport Seva)"
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
            />
            <textarea
              rows={3}
              value={detectBody}
              onChange={(e) => setDetectBody(e.target.value)}
              placeholder="e.g., Your dry-cleaned suit is ready for collection tomorrow before 7 PM at Sharma Laundry."
              className="w-full p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              {detectFeedback ? (
                <p className="text-xs font-semibold text-teal-800">{detectFeedback}</p>
              ) : (
                <span className="text-xs text-slate-500">
                  Duplicates and promotional/OTP messages are ignored automatically.
                </span>
              )}
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold"
              >
                Extract &amp; Save Activity
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Active Reminders Strip */}
      {reminders.length > 0 && (
        <section
          aria-label="Activity reminders"
          className="p-4 sm:p-5 rounded-3xl bg-white border border-amber-200 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BellRing className="w-5 h-5 text-amber-700" />
              <h3 className="text-base font-extrabold text-slate-900">
                Active Activity Reminders ({reminders.length})
              </h3>
            </div>
            <span className="text-xs font-semibold text-slate-500">
              Advance, Same-day, Due-date &amp; Overdue alerts
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {reminders.map((rem) => {
              const badge = getReminderBadgeLabel(rem.reminderType);
              const matchedActivity = activities.find((a) => a.id === rem.activityId);
              return (
                <div
                  key={rem.id}
                  className="p-3.5 pr-10 rounded-2xl bg-slate-50 border border-slate-200 relative space-y-1.5"
                >
                  <button
                    type="button"
                    onClick={() => onDismissReminder(rem)}
                    aria-label={`Dismiss reminder for ${rem.title}`}
                    className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full hover:bg-slate-200 text-slate-500 hover:text-slate-900 flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${badge.classes}`}>
                      {badge.label}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-600">
                      {rem.daysRemaining < 0
                        ? `${Math.abs(rem.daysRemaining)} day(s) overdue`
                        : rem.daysRemaining === 0
                          ? 'Due / Scheduled Today'
                          : rem.daysRemaining === 1
                            ? 'Tomorrow'
                            : `In ${rem.daysRemaining} days`}
                    </span>
                  </div>

                  <p className="text-sm font-extrabold text-slate-900">
                    {rem.title} · <span className="font-semibold text-slate-700">{rem.serviceProvider}</span>
                  </p>
                  <p className="text-xs text-slate-600 line-clamp-2">{rem.requiredAction}</p>

                  {matchedActivity && (
                    <div className="pt-1 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleComplete(matchedActivity)}
                        className="min-h-[32px] px-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Mark Completed</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Search, Origin Filter & Category Selector */}
      <section className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search activity, provider, or action..."
              aria-label="Search activities"
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
            />
          </div>

          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
            {([
              { id: 'all', label: 'All' },
              { id: 'real', label: 'My & Detected' },
              { id: 'demo', label: 'Sample Data' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSourceFilter(tab.id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-colors ${
                  sourceFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
              selectedCategory === 'All'
                ? 'bg-teal-700 border-teal-700 text-white'
                : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
            }`}
          >
            All Categories ({activities.filter((a) => !a.deleted).length})
          </button>
          {ACTIVITY_CATEGORIES.map((cat) => {
            const catCount = activities.filter((a) => !a.deleted && a.category === cat).length;
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'bg-teal-700 border-teal-700 text-white'
                    : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <span>{cat}</span>
                {catCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums ${
                      active ? 'bg-teal-900 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {catCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Four Activity Dashboard Sections: Today, Upcoming, Overdue, Completed */}
      <div className="space-y-5">
        {visibleBuckets.map((section) => {
          const items = partitioned[section.id];
          return (
            <section
              key={section.id}
              aria-label={`${section.title} activities`}
              className="space-y-3"
            >
              <div
                className={`px-4 py-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2 ${section.headerBg}`}
              >
                <div className="flex items-center gap-2.5">
                  {section.id === 'overdue' ? (
                    <AlertTriangle className="w-5 h-5 text-rose-700" />
                  ) : section.id === 'completed' ? (
                    <CheckCircle2 className="w-5 h-5 text-slate-700" />
                  ) : (
                    <CalendarClock className="w-5 h-5 text-teal-800" />
                  )}
                  <div>
                    <h3 className={`text-base font-extrabold ${section.headerText}`}>
                      {section.title}
                    </h3>
                    <p className="text-xs text-slate-600">{section.subtitle}</p>
                  </div>
                </div>
                <span
                  className={`min-w-[28px] h-7 px-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center tabular-nums ${section.countBg}`}
                >
                  {items.length}
                </span>
              </div>

              {items.length === 0 ? (
                <div className="p-5 rounded-2xl bg-white border border-slate-200 text-sm text-slate-500 text-center">
                  {section.emptyText}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {items.map((act) => {
                    const bucket = computeActivityBucket(act, todayIso);
                    const statusBadge = getStatusBadge(act.status, bucket);
                    return (
                      <article
                        key={act.id}
                        data-testid={`activity-card-${act.id}`}
                        className={`p-5 rounded-3xl bg-white border flex flex-col justify-between gap-4 transition-colors ${
                          bucket === 'overdue'
                            ? 'border-rose-200'
                            : act.status === 'completed'
                              ? 'border-slate-200 opacity-90'
                              : 'border-slate-200'
                        }`}
                      >
                        <div className="space-y-3">
                          {/* Top Badges Row */}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0">
                                {getCategoryIcon(act.category)}
                              </div>
                              <span className="text-xs font-bold text-slate-700 truncate">
                                {act.category}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                                  act.isDemo
                                    ? 'bg-amber-50 text-amber-900 border-amber-200'
                                    : act.sourceType === 'detected_message'
                                      ? 'bg-indigo-50 text-indigo-900 border-indigo-200'
                                      : 'bg-slate-100 text-slate-800 border-slate-200'
                                }`}
                              >
                                {act.isDemo
                                  ? 'Sample Data'
                                  : act.sourceType === 'detected_message'
                                    ? 'Auto-Detected'
                                    : 'Added Manually'}
                              </span>
                              <span
                                className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${statusBadge.classes}`}
                              >
                                {statusBadge.label}
                              </span>
                            </div>
                          </div>

                          {/* Title & Provider */}
                          <div>
                            <h4 className="text-lg font-extrabold text-slate-900">
                              {act.title}
                            </h4>
                            <p className="text-sm font-semibold text-teal-800">
                              {act.serviceProvider}
                            </p>
                          </div>

                          {/* Dates Grid */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs">
                            <div className="flex items-start gap-2">
                              <Calendar className="w-3.5 h-3.5 text-slate-500 mt-0.5 shrink-0" />
                              <div>
                                <span className="font-bold text-slate-500 block">
                                  Scheduled Date
                                </span>
                                <span className="font-semibold text-slate-900">
                                  {formatActivityDateHuman(act.scheduledDateIso, todayIso)}
                                  {act.scheduledTimeLabel ? ` · ${act.scheduledTimeLabel}` : ''}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-start gap-2">
                              <Clock className="w-3.5 h-3.5 text-slate-500 mt-0.5 shrink-0" />
                              <div>
                                <span className="font-bold text-slate-500 block">
                                  Collection / Deadline
                                </span>
                                <span className="font-semibold text-slate-900">
                                  {formatActivityDateHuman(act.deadlineIso, todayIso)}
                                </span>
                              </div>
                            </div>
                            <div className="sm:col-span-2 text-[11px] text-slate-500 pt-1 border-t border-slate-200/70 flex flex-wrap justify-between gap-2">
                              <span>
                                Created: {formatActivityDateHuman(act.createdDateIso, todayIso)}
                              </span>
                              <span>Source: {act.sourceChannel}</span>
                            </div>
                          </div>

                          {/* Required Action & Notes */}
                          <div className="space-y-1">
                            <p className="text-sm font-semibold text-slate-900">
                              {act.requiredAction}
                            </p>
                            {act.notes && (
                              <p className="text-xs text-slate-600 line-clamp-2">{act.notes}</p>
                            )}
                          </div>
                        </div>

                        {/* Actions Footer */}
                        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onToggleComplete(act)}
                              className={`min-h-[38px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                                act.status === 'completed'
                                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                                  : 'bg-teal-700 hover:bg-teal-800 text-white'
                              }`}
                            >
                              {act.status === 'completed' ? (
                                <>
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>Reopen</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Mark Completed</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => speakActivity(act)}
                              className="min-h-[38px] px-3 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-900 text-xs font-bold flex items-center gap-1.5 transition-colors"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                              <span>Hear</span>
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {act.sourceMessageId && onOpenSourceMessage && (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenSourceMessage(act.sourceMessageId!, act.sourceChannel)
                                }
                                className="min-h-[38px] px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
                              >
                                Message
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditModal(act)}
                              aria-label={`Edit ${act.title}`}
                              className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteActivity(act)}
                              aria-label={`Delete ${act.title}`}
                              className="w-9 h-9 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 flex items-center justify-center transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Add / Edit Activity Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="activity-modal-title"
        >
          <div className="w-full sm:max-w-lg max-h-[92vh] bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <h2 id="activity-modal-title" className="text-lg font-extrabold text-slate-900">
                {editingActivity ? 'Edit Activity' : 'Add New Activity'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close activity form"
                className="w-9 h-9 rounded-xl hover:bg-slate-100 text-slate-600 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="flex-1 overflow-y-auto p-5 space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-900"
                >
                  {formError}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  Activity Title *
                </label>
                <input
                  type="text"
                  value={formState.title}
                  onChange={(e) => setFormState((s) => ({ ...s, title: e.target.value }))}
                  placeholder="e.g., Laundry Collection, Laptop Repair, Doctor Visit"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 block">
                    Category *
                  </label>
                  <select
                    value={formState.category}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        category: e.target.value as ActivityCategory,
                      }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                  >
                    {ACTIVITY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 block">
                    Service Provider *
                  </label>
                  <input
                    type="text"
                    value={formState.serviceProvider}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, serviceProvider: e.target.value }))
                    }
                    placeholder="e.g., Sharma Laundry, City Clinic"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 block">
                    Scheduled Date
                  </label>
                  <input
                    type="date"
                    value={formState.scheduledDateIso}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, scheduledDateIso: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 block">
                    Time (Optional)
                  </label>
                  <input
                    type="text"
                    value={formState.scheduledTimeLabel}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, scheduledTimeLabel: e.target.value }))
                    }
                    placeholder="e.g., 5:00 PM"
                    className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 block">
                    Deadline Date
                  </label>
                  <input
                    type="date"
                    value={formState.deadlineIso}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, deadlineIso: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  Current Status
                </label>
                <select
                  value={formState.status}
                  onChange={(e) =>
                    setFormState((s) => ({
                      ...s,
                      status: e.target.value as ActivityLifecycleStatus,
                    }))
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                >
                  <option value="pending">Pending</option>
                  <option value="ready">Ready for Collection</option>
                  <option value="scheduled">Scheduled / Confirmed</option>
                  <option value="completed">Completed</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  Required Action *
                </label>
                <textarea
                  rows={2}
                  value={formState.requiredAction}
                  onChange={(e) =>
                    setFormState((s) => ({ ...s, requiredAction: e.target.value }))
                  }
                  placeholder="e.g., Collect dry-cleaned clothes with token slip"
                  className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={formState.notes}
                  onChange={(e) => setFormState((s) => ({ ...s, notes: e.target.value }))}
                  placeholder="Token number, address, or items to carry..."
                  className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold"
                >
                  {editingActivity ? 'Save Changes' : 'Create Activity'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
