import type Echo from 'laravel-echo';

export type User = {
    id: number;
    name: string;
    username: string;
    avatar_url: string;
    followers_count?: number;
    has_stories:boolean;
    has_unseen:boolean;
};

export interface Post {
    id: number;
    user: {
        id: number;
        name: string;
        username: string;
        avatar_url: string;
        has_stories:boolean;
        has_unseen:boolean;
    } | null;
    content: string;
    media_url: string;
    schedule_time: string;
    unlock_time: string;
    expires_at: string;
    likes_count: number;
    is_liked: boolean;
    comments_count: number;
    created_at: string;
    is_owner?: boolean;
    is_anonymous?: boolean;
    postable?: {
        id?: number;
        name?: string;
        logo_url?: string;
        owner_id?: number;
    };
    postable_type: string;
    is_saved: boolean;
    visibility: 'private' | 'public';
    is_group_owner?: boolean;
    is_page_owner?: boolean;
    views_count: number;
}

export interface Group {
    id: number;
    owner_id: number;
    name: string;
    description: string;
    visibility: string;
    logo_url: string;
    banner_url: string;
    created_at: string;
    followers_count: number;
    is_followed: boolean;
}

export interface Page {
    id: number;
    owner_id: number;
    owner: {
        id: number;
        name: string;
        username: string;
        avatar_url: string;
    };
    name: string;
    description?: string;
    logo_url?: string;
    banner_url?: string;
    created_at: string;
    followers_count: number;
    is_followed: boolean;
    posts: Post[];
}

export type Reel = {
    id: number;
    user_id: number;
    video_url: string;
    caption: string;
    audio_name: string;
    audio_url: string;
    likes_count: number;
    comments_count: number;
    created_at: string;
    is_owner: boolean;
    is_followed: boolean;
    is_liked: boolean;
    is_saved: boolean;
    public_id: number;
    views_count: number;
    user: {
        id: number;
        name: string;
        username: string;
        avatar_url: string;
    };
    reelable: {
        id: number;
        name: string;
        owner_id: number;
        logo_url: string;
    };
    reelable_type: string;
};

export type Request = {
    id: number;
    group: {
        id: number;
        name: string;
        logo_url: string;
    };
    answer: string;
    user: {
        id: number;
        username: string;
        avatar_url: string;
    };
    status: string;
    created_at: string;
};

export interface Notification {
    id: string;
    type: string;
    read_at: string;
    data: {
        user_id: number;
        user_name: string;
        user_avatar: string;
        post_id: number;
        type: string;
        message: string;
        link: string;
        followig_id?: number;
        comment_content?: string;
        message_key?: string;
        message_params?: Record<string, unknown>
    };
    created_at: string;
}


export type UserConversationTypingParams = {
    echo: Echo<'reverb'> | null;
    conversationId: number | null;
    currentUserId?: number;
    messageInput: string;
    isSending?: boolean;
    isRecording?: boolean;
}

export type CallType = 'audio' | 'video';

export type CallState = | 'idle' | 'calling' | 'ringing' | 'connecting' | 'connected' | 'ended';

export interface CallPeer {
    id: number | string;
    name: string;
    avatar?: string;
}

export type SignalMessage =
    | { type: 'call-invite'; callId: string; conversationId: number; callType: CallType; from: CallPeer }
    | { type: 'call-accept'; callId: string; callType?: CallType }
    | { type: 'call-reject'; callId: string }
    | { type: 'call-busy'; callId: string }
    | {
        type: 'call-end';
        callId: string;
        status?: 'completed' | 'cancelled';
        duration?: number;
        endedAt?: string;
    }
    | { type: 'call-missed'; callId: string }
    | { type: 'webrtc-offer'; callId: string; sdp: RTCSessionDescriptionInit }
    | { type: 'webrtc-answer'; callId: string; sdp: RTCSessionDescriptionInit }
    | { type: 'ice-candidate'; callId: string; candidate: RTCIceCandidateInit };

export type Call = {
    id: number;
    message_id: number;
    caller_id: number;
    receiver_id: number;
    type: 'audio' | 'video';
    status: string;
    started_at: string;
    ended_at: string | null;
    duration: number | string | null;
    created_at: string;
}

export interface DocumentAttachment {
    file_url: string;
    file_name: string;
    file_size?: number;
    mime_type?: string;
}

export type Conversation = {
    id: number;
    name: string;
    avatar_url: string;
    unread: number;
    latest_message: {
        id: number;
        content: string;
        created_at: string;
        is_read: boolean;
        media_url?: string | null;
        medias_count: number;
        call: Call
    } | null;
    time: string;
    online: boolean;
    theme: string | null;
    user: {
        id: number;
        name: string;
        avatar_url: string;
        username: string;
        online: boolean;
        show_online: boolean;
        last_seen_at: string | null;
        is_blocked: boolean;
    }
};

export type Story = {
    id: number;
    user_id: number;
    page_id?: number | null;
    type: 'text' | 'image' | 'video',
    media_url?: string;
    text_content?: string;
    caption?: string;
    expires_at: string;
    gradient_class?: string;
    user: {
        id: number;
        name: string;
        username: string;
        avatar_url: string;
    };
    views_count: number;
    hasUnseen: boolean;
    created_at: string;
    is_liked: boolean;
    is_seen: boolean;
    page?: {
        id: number;
        owner_id: number;
        name: string;
        logo_url: string;
    } | null;
}

export type StoryType = 'video' | 'image' | 'text';

export type Track = {
    id: number;
    name: string;
    artist_name: string;
    audio: string;
    shareurl: string;
    image?:string;
}