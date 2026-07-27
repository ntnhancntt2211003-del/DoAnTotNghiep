import React from 'react'
import { useSearchParams } from 'react-router-dom'
import { ClipboardList, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import MyFeedbackList from './components/MyFeedbackList'
import SubmitFeedbackForm from './components/SubmitFeedbackForm'

type FeedbackTab = 'my' | 'submit'

const TABS: { key: FeedbackTab; label: string; icon: React.ElementType }[] = [
  { key: 'my', label: 'Phản hồi của tôi', icon: ClipboardList },
  { key: 'submit', label: 'Gửi phản hồi mới', icon: Plus },
]

const TAB_DESCRIPTION: Record<FeedbackTab, string> = {
  my: 'Theo dõi trạng thái các phản hồi đã gửi',
  submit: 'Ý kiến của bạn giúp UMC Electronics cải thiện môi trường làm việc',
}

const FeedbackPage: React.FC = () => {
  // Tab nằm trên URL (?tab=submit) để link từ nơi khác mở thẳng form gửi được
  const [searchParams, setSearchParams] = useSearchParams()
  const tab: FeedbackTab = searchParams.get('tab') === 'submit' ? 'submit' : 'my'

  const goToTab = (next: FeedbackTab) => {
    setSearchParams(next === 'submit' ? { tab: 'submit' } : {}, { replace: true })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Phản hồi</h1>
        <p className="text-sm text-[hsl(var(--muted-foreground))]">{TAB_DESCRIPTION[tab]}</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-[hsl(var(--border))]">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => goToTab(key)}
            className={cn(
              'flex items-center gap-2 border-b-2 px-4 py-2 text-sm font-medium transition-colors -mb-px',
              tab === key
                ? 'border-[hsl(var(--primary))] text-[hsl(var(--primary))]'
                : 'border-transparent text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]'
            )}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {tab === 'my' ? (
        <MyFeedbackList onCreateNew={() => goToTab('submit')} />
      ) : (
        <SubmitFeedbackForm onSubmitted={() => goToTab('my')} onCancel={() => goToTab('my')} />
      )}
    </div>
  )
}

export default FeedbackPage
