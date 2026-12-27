// HARIZA SOCIAL - frontend
// Talks to the REST API in backend/api.js. English is the default language.
const $ = (id) => document.getElementById(id);
let token = localStorage.getItem('hariza-token') || '';
let me = null;
// v125: wallet state init/applyLanguage se PEHLE. Pehle ye declarations
// init() ke baad theen, applyLanguage -> renderWalletTiles TDZ error se
// poori script ruk jati thi aur wallet button ka handler kabhi lagta hi nahi tha.
let walletPaymentMethods = [];
let walletDepositTiles = [
  { coins: 500, bonusCoins: 50, amountPkr: 50 },
  { coins: 1000, bonusCoins: 100, amountPkr: 100 },
  { coins: 1500, bonusCoins: 150, amountPkr: 150 },
  { coins: 2000, bonusCoins: 200, amountPkr: 200 },
  { coins: 3000, bonusCoins: 300, amountPkr: 300 },
  { coins: 5000, bonusCoins: 500, amountPkr: 500 },
  { coins: 10000, bonusCoins: 1000, amountPkr: 1000 },
];
let walletSelectedTile = 0;
let walletLoadPromise = null;

// v126: compact coin numbers (Muhammad): 1000 = 1K, 1000000 = 1M,
// 47000000 = 47M, 1000000000 = 1B. Chhoti jagah (header, Live, gift
// panel) compact; wallet detail/record mein exact poora number.
function fmtCoinsExact(n) {
  const v = Number(n);
  return (Number.isFinite(v) ? v : 0).toLocaleString('en-US');
}
function fmtCoins(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return '0';
  const sign = v < 0 ? '-' : '';
  let abs = Math.abs(v);
  if (abs < 1000) return sign + String(Math.round(abs * 100) / 100);
  const units = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
  for (let i = 0; i < units.length; i++) {
    const div = units[i][0]; let suffix = units[i][1];
    if (abs < div) continue;
    let scaled = abs / div;
    // 999,999 jaisi value 1000K na bane, agle unit par 1M bane.
    if (scaled >= 999.95 && i > 0) { scaled = abs / units[i - 1][0]; suffix = units[i - 1][1]; }
    const decimals = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
    let text = scaled.toFixed(decimals);
    if (text.includes('.')) text = text.replace(/0+$/, '').replace(/\.$/, '');
    return sign + text + suffix;
  }
  return sign + fmtCoinsExact(abs);
}
// Header/Live compact + title (tooltip) mein exact; wallet detail exact.
function setCoinBalances(coins) {
  const exact = fmtCoinsExact(coins);
  ['topCoins', 'liveCoins'].forEach(id => {
    const el = $(id);
    if (el) { el.textContent = fmtCoins(coins); el.title = exact; }
  });
  const walletEl = $('walletCoins');
  if (walletEl) { walletEl.textContent = exact; walletEl.title = exact; }
  const btn = $('walletBtn');
  if (btn) btn.title = exact;
}

const I18N = {
  en: { login: 'Log in', signup: 'Sign up', downloadApp: '⬇ Download App', home: 'Home', explore: 'Explore', create: 'Create', reels: 'Reels', moreWord: 'More', lessWord: 'Less', profile: 'Profile', post: 'Post', posts: 'Posts', allWord:'All', videosWord:'Videos', noPostsYet:'No posts yet.', noVideosYet:'No videos yet.', followers: 'Followers', following: 'Following', saveProfile: 'Save profile', security: 'Security', changePassword: 'Change password', logout: 'Log out', deleteAccount: 'Delete account', communityRules:'🛡️ Community Rules', rulesNoAbuse:'No abusive language.', rulesNoWrong:'No wrong/harmful content.', rulesRespect:'Respect everyone. No hate, no vulgar content, no spam and no scams.', rulesAutoDelete:'Abusive comments and posts are auto-deleted and the account receives a warning.', rulesStrikes:'Warning 1: warning only. Warning 2: 24-hour restriction. Warning 3: 7-day restriction from posting and commenting.', rulesReport:'See wrong content? Report it. The official team reviews reports and can delete the content and warn the account.', warningStatus:'Your warnings', noWarnings:'No warnings. Keep it clean!', restrictedUntil:'Restricted until', modRemovedComment:'Your comment was removed because it breaks HARIZA Community Rules.', modRemovedPost:'Your post was removed because it breaks HARIZA Community Rules.', modRemovedStatus:'Your status was removed because it breaks HARIZA Community Rules.', statusTextBtn:'✍️ Text', statusWriteText:'✍️ Write text on your status', statusTextPlaceholder:'Write your status text...', statusPreviewHint:'Write text above, or choose a Picture / Video — your text will appear here in the preview', statusYourText:'Your text', statusTextStyle:'Text style', statusStyleBold:'Bold', statusStyleNoBorder:'No border', statusStyleShadow:'Shadow', statusStyleOutline:'Outline', statusStyleBox:'Light background behind text (box)', statusTextColour:'Text colour', statusBgColour:'Background colour', mentionHint:'Tag people with @username', mentionNoResults:'No people found', mentionPeople:'Tag people', modWarningOf:'Warning {n} of 3.', modRestricted:'Your account is restricted because of Community Rules warnings. You cannot post or comment until {date}.', reportsTitle:'⚠️ Content Reports', deleteWarn:'Delete + Warn', dismissReport:'Dismiss', live:'🔴 Live', coins:'🪙 Coins', balance:'Balance', depositWithdraw:'Deposit / Withdraw', walletKindLabel:'Deposit or Withdrawal', walletMethodLabel:'Payment method', walletCoinsLabel:'Coins (100 coins = Rs 10)', walletSubmit:'Send request', walletTilesTitle:'Choose a coin pack', walletFreeCoins:'FREE', walletBonusWord:'Bonus', walletTotalWord:'Total', walletTileHint:'Tap a pack, then choose how to pay.', walletManualHint:'Manual approval is required. Deposit coins are added after the admin verifies payment and approves. Withdrawal is minimum 5000 coins, coins are held on request and returned if rejected. Wrong number/account is the user responsibility.', walletDepositTo:'Send payment to', walletNumberSoon:'number coming soon', walletAddressSoon:'address coming soon', walletNameWord:'Name', walletNetworkWord:'Network', walletBinanceWarn:'Warning: send only on the shown network. Sending on the wrong network can lose your money forever.', walletQrScan:'Scan QR or copy the address below', walletCopyAddress:'Copy address', walletCopied:'Address copied!', walletYourSender:'Your sending number/account', walletYourReceiver:'Your number/account to receive withdrawal', walletTxnPlaceholder:'Transaction ID / Hash', walletTitlePlaceholder:'Name on account', walletStatusPending:'Pending approval', walletStatusApproved:'Approved', walletStatusPaid:'Paid', walletStatusRejected:'Rejected', walletNoRequests:'No deposit/withdraw request yet.', adminWalletTitle:'💳 Deposit / Withdrawal Requests', adminWalletPending:'Pending', adminWalletRecent:'Recent decided', adminWalletNone:'No pending request.', approveWord:'Approve', rejectWord:'Reject', liveTitle:'Live title', liveFilter:'Live filter', cameraOn:'📷 Camera On', goLive:'🔴 Go Live', endLive:'⏹ End Live', flip:'🔄 Flip', liveRule:'First 500 users get lifetime free Live. Other users unlock Live at 1,000 followers.', liveNow:'🔴 Live Now', watchLive:'Watch Live', noLive:'No one is live right now.', youAreLive:'You are LIVE.', liveEnded:'Live has ended.', cameraReady:'Camera is on. Press Go Live.', cameraPermission:'Camera permission was not granted. Please allow camera access.', micBusyCameraOn:'Camera is on, but the microphone is busy in another app. Close other apps using the mic, then tap Camera On again. You can still Go Live with video.', viewers:'viewers', heart:'❤️ Heart', send:'Send', writeLiveComment:'Write a live comment', gift:'🎁 Gift', leave:'Leave', giftGoal:'Gift goal (coins)', setGoal:'Set Goal', commentsOff:'Comments Off', commentsOn:'Comments On', editTitle:'Edit Title', pinned:'📌 Pinned', pin:'Pin', unpin:'Unpin', muteViewer:'Mute', blockViewer:'Block', topGifters:'Top gifters', goal:'Goal', coinsWord:'coins', liveSummary:'Live Summary', duration:'Duration', totalViewers:'Total viewers', peakViewers:'Peak viewers', heartsWord:'Hearts', giftsWord:'Gifts', coinsEarned:'Coins earned', diamondsEarned:'Diamonds earned', sentGift:'sent', bigGiftWord:'BIG', confirmBigGift:'Send {name} for {coins} coins?', joinLiveFirst:'Join a live first.', notEnoughCoins:'Not enough coins.', ownLiveGift:'You cannot send a gift to your own live.', yourCoins:'Your coins', liveSetup:'Set up your LIVE', topic:'Topic', audience:'Audience', everyone:'Everyone', followersOnly:'Followers only', commentsWord:'Comments', topicChat:'Chat', topicFunny:'Funny', topicMusic:'Music', topicQa:'Q&A', topicBusiness:'Business', topicOther:'Other', titleChip1:'Chat with me live', titleChip2:'Ask me anything', titleChip3:'Funny live chat', titleChip4:'Welcome to my LIVE', titleChip5:'Come and say hello', giftsOffMsg:'Gifts are turned off for this live.', match:'⚔️ Match', inviteMatch:'Invite to Match', accept:'Accept', reject:'Reject', battleInvite:'invited you to a Match', battleEnds:'ends in', winner:'Winner', draw:'Draw', endBattle:'End Match', joinAsGuest:'Join as Guest', guestRequestSent:'Guest request sent', guestInvite:'invited you as a guest', guests:'Guests', removeGuest:'Remove', leaveGuest:'Leave Guest', makeModerator:'Make Moderator', moderator:'Moderator', keywordFilter:'Filtered words (comma separated)', save:'Save', poll:'Poll', pollQuestion:'Poll question', pollOptions:'Options (comma separated)', startPoll:'Start Poll', endPoll:'End Poll', shareLive:'Share', linkCopied:'Live link copied', scheduleLive:'Schedule LIVE', remindMe:'Remind me', scheduledLives:'Scheduled LIVEs', topViewers:'Top viewers', downloadReplay:'Download Replay', question:'Question', questions:'Questions', videoMode:'Video', audioMode:'Audio', inviteGuest:'Invite Guest', backgroundSong:'Background song', noSong:'No song', playSong:'▶ Play', pauseSong:'⏸ Pause', volume:'Volume', nowPlaying:'🎵 Now playing', myAudio:'📁 My Audio', audioCopyright:'Only play your own audio or audio you have permission to use.', tapIcon:'Tap icon', micOn:'🎤 Mic On', micOff:'🔇 Mic Off', cameraOff:'📷 Camera Off', shareWithFriends:'Share with friends', searchFriends:'Search friends', sendToFriends:'Send to selected friends', shareOutside:'Share / Copy link', noShareFriends:'No friends found. Follow each other to share inside HARIZA.', liveShared:'Live shared with your friends.', selectFriend:'Select at least one friend.', joinLiveToShare:'Join or start a live first to share it.', tapToWatchLive:'Tap to watch LIVE', liveInReels:'is live now', follow:'Follow', requested:'Requested', moreOptions:'More', liveSettingsWord:'Settings', flipWord:'Flip', filterWord:'Filter', messageWord:'Message', chatEmptySearch:'No people found for this search.', chatEmpty:'People you follow, your followers and your conversations will show here.', liveOptions:'Live options', close:'Close', addEmoji:'Add emoji', hostSettings:'⚙️ Live settings', matchGuests:'⚔️ Match & guests', safetyPoll:'🛡️ Safety & poll', songOptions:'🎵 Song', guestOptions:'🎙️ Guest options', guestSeatHost:'Host', guestWaiting:'Invited… waiting to accept', guestConnecting:'Connecting…', guestReconnecting:'Reconnecting…', guestConnWeak:'Connection is weak. Both try the same Wi-Fi or change network, then invite again.', tapToHear:'🔊 Tap to hear sound', guestOnMic:'🎙️ On mic', guestAccepted:'You are accepted as a guest. Turn on your camera and mic to come on mic.', guestJoinMic:'Join Guest', guestCameraBlocked:'Camera/mic permission was blocked. Allow camera and microphone for HARIZA in your browser settings, then tap Join Guest again.', guestInvitedMsg:'invited — waiting for them to accept. They will appear at the top with you.', guestCameOnMic:'is now on mic at the top.', walletWord:'🪙 Wallet', liveInfo:'ℹ️ Live information', micWord:'Mic', cameraWord:'Camera', chatWord:'Chat', requestSeat:'Request', fanClubJoin:'💛 Join Team · 1 coin', fanClubJoined:'💛 Team member', fanClubWelcome:'💛 Welcome to the Fan Club team!', fanClubTitle:'💛 Fan Club', dailyTasks:'Daily tasks', claimWord:'Claim', claimedWord:'Claimed ✓', taskCheckin:'Check in daily', taskHearts:'Send 20 hearts', taskGift:'Send a gift', taskComment:'Comment 3 times', taskWatch:'Watch LIVE 5 minutes', membersWord:'Members', topMembers:'🏆 Top members', addWord:'Add', profileViews:'Profile views', whoViewed:'👁 Who viewed your profile', noProfileViewers:'No one has viewed your profile yet.', seeAllViewers:'More · See all ({n} more)', showLessViewers:'Show less', viewsPeople:'{views} views · {people} people', fanLevel:'Fan Lv.{n}', levelUp:'🎉 Level up! You are now Fan Lv.{n}', liveGoal:'LIVE goal', roseWord:'Rose', typeComment:'Type...', notificationsTitle:'Notifications', followRequestsTitle:'Follow Requests', blueTickRequestsTitle:'☑️ Blue Tick Requests', wantsToFollow:'wants to follow you', approveWord:'Approve', noNotifications:'No notifications yet.', notifLikePost:'{name} liked your post.', notifLikeReel:'{name} liked your reel.', notifCommentPost:'{name} commented on your post.', notifCommentReel:'{name} commented on your reel.', notifCommentReply:'{name} replied to your comment.', notifCommentLike:'{name} liked your comment.', notifFollow:'{name} started following you.', notifFollowRequest:'{name} requested to follow you.', notifFollowAccepted:'{name} accepted your follow request.', notifMessage:'{name} sent you a message.', notifCallVideo:'{name} is calling you (video).', notifCallAudio:'{name} is calling you (audio).', notifInviteJoinedFollowing:'{name} joined HARIZA SOCIAL using your invite link and started following you.', notifInviteJoinedRequested:'{name} joined HARIZA SOCIAL using your invite link and requested to follow you.', notifInviteMilestone:'Congratulations! You invited {count} friends and earned the {badge} badge.', notifInviteBlueTick:'Congratulations! You invited {count} friends and are now eligible to request a blue tick.', notifBlueApproved:'Congratulations! Your blue tick request was approved. Your account is now verified.', notifBlueGranted:'Congratulations! HARIZA SOCIAL has given your account a blue tick. Your account is now verified.', notifBlueRejected:'Your blue tick request was not approved this time. You can request again later.', notifBlueRemoved:'Your blue tick has been removed by HARIZA SOCIAL.', notifBlueRequest:'{name} requested a blue tick.', notifWarningOwner:'{name} now has {count} warnings. Owner decision needed.', notifReport:'{name} reported a {kind} for breaking Community Rules. Tap to review.', notifKindPost:'post', notifKindReel:'reel', notifKindComment:'comment', notifLiveShare:'{name} shared a LIVE with you: "{title}"', notifLiveBattle:'{name} invited you to a LIVE Match battle.', notifLiveGuest:'{name} invited you to join their LIVE as a guest.', notifLiveModerator:'{name} made you a moderator in their LIVE.', notifLiveScheduled:'{name} scheduled a LIVE: "{title}"', notifLiveReminder:'Reminder: {name} scheduled LIVE "{title}" is starting now.', notifPostUnavailable:'This post is no longer available.', notifLiveUnavailable:'This LIVE is no longer available.', notifJustNow:'Just now', notifMinutesAgo:'{n} minutes ago', notifHoursAgo:'{n} hours ago', notifDaysAgo:'{n} days ago', videoUnavailable:'This video cannot play right now. It is an old video and the old storage is temporarily blocked.', restoreVideo:'Re-upload this video to restore it', restoringVideo:'Restoring... {n}%', videoRestored:'Video restored ✓', dpCoverUnavailable:'Your old DP / cover cannot load because the old storage is temporarily blocked. Please add your DP and cover again - the new ones will work.', addDpAgain:'Add DP again', addCoverAgain:'Add cover again', uploadingWord:'Uploading...', uploadDone:'Upload complete ✓', uploadFailed:'Upload failed', uploadCancelled:'Upload cancelled', cancelWord:'Cancel', retryWord:'Retry', publishingWord:'Publishing...', doNotClose:'Please keep the app open until it finishes.', adminStatsTitle:'👑 Admin — App Statistics', totalUsersWord:'Total Users', viewsWord:'views', newUsersToday:'New Users Today', newUsers7Days:'New Users (7 days)', totalVideosWord:'Total Videos', latestUsersWord:'Latest Users', joinedWord:'joined', videoReply:'🎥 Video reply', replyingWithVideo:'Replying with a video to', viewOriginal:'View original', notifVideoReply:'{name} replied to your comment with a video.', videoReplyNeedVideo:'A video reply must have a video. Please select a video first.', videoReplyPublished:'Video reply published.' , offerTitle:'🎁 Hariza Coins Offer', offerJoin:'🪙 10 coins on joining · Refer a friend: you get 300 coins, your friend gets 100 coins', offerValue:'🪙 100 coins = Rs 10', offerPurchase:'💳 Purchase: minimum 500 coins = Rs 50', offerWithdraw:'💸 Withdrawal: at 5000 coins = Rs 500, once a week', offerFake:'🚫 Fake/multiple IDs and VPN do not get coins — the system detects them automatically.', offerManual:'✅ Every purchase/withdrawal is completed after manual approval. Payment is not automatic inside the app.', walletTitle:'🪙 Hariza Wallet', walletLoading:'Loading wallet...', walletCoinsWord:'Coins', walletRecent:'Recent requests', walletKindDeposit:'Deposit / Coins Purchase (min 500 coins / Rs 50)', walletKindWithdraw:'Withdrawal (5000 coins / Rs 500, once a week)', walletNetworkOption:'USDT only on TRC20 (Tron) network', signupOfferHint:'🎁 Get 10 coins on joining. If you create your account from a friend’s invite link, you get 100 coins and your friend gets 300 coins extra. 100 coins = Rs 10. Purchase minimum 500 coins (Rs 50). Withdrawal at 5000 coins (Rs 500), once a week, after manual approval. Fake/multiple IDs and VPN do not get coins.', inviteShareText:'Join me on HARIZA SOCIAL — Connect Your World. Get 10 coins on joining. Create your account from my link and I get 300 coins and you get 100 extra coins. 100 coins = Rs 10. Withdrawal at 5000 coins (Rs 500), once a week. Create your account here: ', inviteBannerText:' invited you to HARIZA SOCIAL — 10 coins on joining, and on referral you get 100 coins and the inviter gets 300 extra coins. 100 coins = Rs 10. Withdrawal at 5000 coins (Rs 500), once a week, after manual approval.', inviteRewardsTitle:'🎁 Invite Rewards — Refer friends and earn coins', inviteRewardsBody:'🪙 10 coins on joining. For every friend who joins by referral, you get 300 coins and your friend gets 100 extra coins. 100 coins = Rs 10. Purchase minimum 500 coins (Rs 50). Withdrawal at 5000 coins (Rs 500), once a week, after manual approval. Fake/multiple IDs and VPN do not get coins — only the first ID on one network/IP and one device gets coins, the system detects it automatically.', inviteEarned:'Earned from referrals: ', noBadgeYet:'No badge yet', invitesWord:'invites', inviteMoreFor:' more for ', highestBadge:' — highest badge earned', badgesWord:'Badges', noInvitesYet:'No invites yet. Share your link and become the first Top Inviter.', topInvitersFail:'Top inviters could not be loaded.', signupJoinCoins:'Join offer: you got 10 coins.', signupReferCoins:' Refer offer: you got 100 coins and your friend got 300 extra coins.', accountCreated:'Account created. 🎉 ', coinValueLine:' 100 coins = Rs 10. Withdrawal at 5000 coins (Rs 500), once a week, after manual approval.', recoveryCodeLine:'Your recovery code is: ', recoverySaveLine:'\nWrite it in a safe place. You will need this code to reset your password.', serverNoReply:'The server is not responding. Please try again.', selectMediaOnly:'Please select only a picture, video or song.', pictureSelectedSong:'Picture selected. You can now also select a Song; the full song will play with the picture.', fileReadFail:'The file could not be read.', selectPicVideoWithSong:'Please also select a Picture or Video with the App Song.', noSongCategory:'There is no song in this category yet. First upload a Song and write its category and album, then it will appear here in App Songs.', appSongSelected:'App Song selected. Now select a Picture or Video and Post.', draftSaved:'Draft saved (on this device).', noDraft:'No draft is saved.', draftLoaded:'Draft loaded. Edit it and Publish.', draftLoadFail:'The draft could not be loaded.', reportPostConfirm:'Report this post?', deletePostConfirm:'Delete this post? It will not come back.', cameraPermFail:'Camera permission was not granted. Please allow the camera in browser/app settings.', cameraAllowed:'Camera allowed ✅ For the gallery, select Picture/Video in Create; the browser will ask permission there.', cameraMicAllowFail:'Camera was not allowed. Please allow Camera and Microphone in browser/app settings.', joinGroupFirst:'Join the group first, then post.', noSavedPosts:'No saved posts yet.', flaggedSignups:'🚫 Flagged Signups (coins stopped)', flaggedWord:'🚫 Flagged (fake/VPN)', postsLoadFail:'Posts could not be loaded: ', profileRefreshFail:'Profile could not be refreshed: ', installIos:'To install the app on iPhone/iPad, tap the Share button in Safari, then select "Add to Home Screen".', installAndroid:'To install the app, select "Install app" or "Add to Home screen" in the browser menu (⋮).', confirmTapAgain:'Are you sure? Tap again', depositWord:'Deposit', withdrawalWord:'Withdrawal', bankAnyLabel:'Bank (any bank)', downloadHint:'Install HARIZA SOCIAL on your mobile or computer.', inviteFriendsWord:'🎁 Invite Friends', createGroupWord:'👥 Create Group', addStatusWord:'⭕ Add Status', settingsWord:'⚙️ Settings', createPostWord:'➕ Create Post' , messagesNav:'Messages', groupsLoading:'Loading groups...', songSearchPlaceholder:'Search song, album or singer', oneAccountHint:'One account per mobile number and one account per email.', publicGroups:'👥 Public Groups', allGroups:'All Groups', harizaSongs:'🎵 Hariza Songs', songsHint:'Add an App Song to a picture or video. Naat, Hindi, Pakistani, Urdu, Punjabi, Pashto, Sindhi and US songs.', exploreSongs:'Explore Songs', connectWorldHint:'Connect Your World. Share pictures, videos, songs, status and groups with everyone.', inviteModalHint:'Share your personal invite link. When a friend creates an account with your link, they will follow you automatically and you will get a notification.', yourInviteLink:'Your invite link', copyLink:'📋 Copy Link', shareWord:'↗ Share', topInviters:'🏆 Top Inviters', loadingTopInviters:'Loading top inviters...' },
  ur: { login: 'لاگ ان', signup: 'اکاؤنٹ بنائیں', downloadApp: '⬇ ایپ ڈاؤن لوڈ کریں', home: 'ہوم', explore: 'دریافت', create: 'بنائیں', reels: 'ریلز', moreWord: 'مزید', lessWord: 'کم', profile: 'پروفائل', post: 'پوسٹ کریں', posts: 'پوسٹس', allWord:'سب', videosWord:'ویڈیوز', noPostsYet:'ابھی کوئی پوسٹ نہیں ہے۔', noVideosYet:'ابھی کوئی ویڈیو نہیں ہے۔', followers: 'فالوورز', following: 'فالونگ', saveProfile: 'پروفائل محفوظ کریں', security: 'حفاظت', changePassword: 'پاس ورڈ بدلیں', logout: 'لاگ آؤٹ', deleteAccount: 'اکاؤنٹ ختم کریں', communityRules:'🛡️ کمیونٹی قوانین', rulesNoAbuse:'کوئی گالی نہیں۔', rulesNoWrong:'کوئی غلط یا نقصان دہ مواد نہیں۔', rulesRespect:'سب کا احترام کریں۔ نفرت، فحش مواد، سپام اور دھوکا منع ہے۔', rulesAutoDelete:'گالی والے تبصرے اور پوسٹس خودکار طور پر حذف ہو جاتے ہیں اور اکاؤنٹ کو وارننگ ملتی ہے۔', rulesStrikes:'وارننگ 1: صرف وارننگ۔ وارننگ 2: 24 گھنٹے کی پابندی۔ وارننگ 3: پوسٹ اور تبصرے پر 7 دن کی پابندی۔', rulesReport:'غلط مواد نظر آئے تو رپورٹ کریں۔ آفیشل ٹیم رپورٹ دیکھ کر مواد حذف اور اکاؤنٹ کو وارننگ دے سکتی ہے۔', warningStatus:'آپ کی وارننگز', noWarnings:'کوئی وارننگ نہیں۔ اسی طرح صاف رکھیں!', restrictedUntil:'پابندی ختم ہوگی', modRemovedComment:'آپ کا تبصرہ حذف کر دیا گیا کیونکہ یہ حریزہ کمیونٹی قوانین کے خلاف ہے۔', modRemovedPost:'آپ کی پوسٹ حذف کر دی گئی کیونکہ یہ حریزہ کمیونٹی قوانین کے خلاف ہے۔', modRemovedStatus:'آپ کا اسٹیٹس حذف کر دیا گیا کیونکہ یہ حریزہ کمیونٹی قوانین کے خلاف ہے۔', statusTextBtn:'✍️ متن', statusWriteText:'✍️ اسٹیٹس پر متن لکھیں', statusTextPlaceholder:'اسٹیٹس کا متن لکھیں...', statusPreviewHint:'اوپر متن لکھیں، یا تصویر / ویڈیو منتخب کریں — آپ کا متن یہاں پیش نظارے میں نظر آئے گا', statusYourText:'آپ کا متن', statusTextStyle:'متن کا اسٹائل', statusStyleBold:'موٹا (Bold)', statusStyleNoBorder:'بغیر بارڈر', statusStyleShadow:'سایہ (Shadow)', statusStyleOutline:'آؤٹ لائن', statusStyleBox:'متن کے پیچھے ہلکا پس منظر (باکس)', statusTextColour:'متن کا رنگ', statusBgColour:'پس منظر کا رنگ', mentionHint:'@username لکھ کر لوگوں کو ٹیگ کریں', mentionNoResults:'کوئی شخص نہیں ملا', mentionPeople:'لوگوں کو ٹیگ کریں', modWarningOf:'وارننگ {n} از 3۔', modRestricted:'کمیونٹی قوانین کی وارننگز کی وجہ سے آپ کے اکاؤنٹ پر پابندی ہے۔ آپ {date} تک پوسٹ یا تبصرہ نہیں کر سکتے۔', reportsTitle:'⚠️ مواد کی رپورٹس', deleteWarn:'حذف + وارننگ', dismissReport:'خارج کریں', live:'🔴 لائیو', coins:'🪙 کوائنز', balance:'بیلنس', depositWithdraw:'جمع / نکالیں', walletKindLabel:'ڈپازٹ یا ودڈرال', walletMethodLabel:'ادائیگی کا طریقہ', walletCoinsLabel:'کوائنز (100 کوائنز = 10 روپے)', walletSubmit:'درخواست بھیجیں', walletTilesTitle:'کوائن پیک منتخب کریں', walletFreeCoins:'مفت کوائنز', walletBonusWord:'بونس', walletTotalWord:'کل', walletTileHint:'پیک پر ٹیپ کریں، پھر ادائیگی کا طریقہ منتخب کریں۔', walletManualHint:'دستی منظوری لازمی ہے۔ ڈپازٹ کے کوائنز ادائیگی کی تصدیق اور ایڈمن منظوری کے بعد شامل ہوں گے۔ ودڈرال کم از کم 5000 کوائنز ہے، درخواست پر کوائنز روک لیے جاتے ہیں اور مسترد ہونے پر واپس آ جاتے ہیں۔ غلط نمبر/اکاؤنٹ کی ذمہ داری صارف کی ہوگی۔', walletDepositTo:'ادائیگی اس پر بھیجیں', walletNumberSoon:'نمبر جلد آئے گا', walletAddressSoon:'ایڈریس جلد آئے گا', walletNameWord:'نام', walletNetworkWord:'نیٹ ورک', walletBinanceWarn:'انتباہ: صرف دکھائے گئے نیٹ ورک پر بھیجیں۔ غلط نیٹ ورک پر بھیجنے سے پیسے ہمیشہ کے لیے ضائع ہو سکتے ہیں۔', walletQrScan:'QR اسکین کریں یا نیچے ایڈریس کاپی کریں', walletCopyAddress:'ایڈریس کاپی کریں', walletCopied:'ایڈریس کاپی ہو گیا!', walletYourSender:'آپ کا بھیجنے والا نمبر/اکاؤنٹ', walletYourReceiver:'آپ کا نمبر/اکاؤنٹ جس پر ودڈرال ملے گا', walletTxnPlaceholder:'ٹرانزیکشن آئی ڈی / ہیش', walletTitlePlaceholder:'اکاؤنٹ پر نام', walletStatusPending:'منظوری باقی ہے', walletStatusApproved:'منظور ہو گیا', walletStatusPaid:'ادا کر دیا گیا', walletStatusRejected:'مسترد ہو گیا', walletNoRequests:'ابھی کوئی ڈپازٹ/ودڈرال درخواست نہیں۔', adminWalletTitle:'💳 ڈپازٹ / ودڈرال درخواستیں', adminWalletPending:'باقی درخواستیں', adminWalletRecent:'حالیہ فیصلے', adminWalletNone:'کوئی باقی درخواست نہیں۔', approveWord:'منظور کریں', rejectWord:'مسترد کریں', liveTitle:'لائیو کا عنوان', liveFilter:'لائیو فلٹر', cameraOn:'📷 کیمرہ آن', goLive:'🔴 لائیو جائیں', endLive:'⏹ لائیو ختم', flip:'🔄 پلٹیں', liveRule:'پہلے 500 صارفین کے لیے لائیو ہمیشہ مفت ہے۔ باقی صارفین کے لیے 1,000 فالوورز پر لائیو کھلے گا۔', liveNow:'🔴 ابھی لائیو', watchLive:'لائیو دیکھیں', noLive:'ابھی کوئی لائیو نہیں ہے۔', youAreLive:'آپ لائیو ہیں۔', liveEnded:'لائیو ختم ہو گئی ہے۔', cameraReady:'کیمرہ آن ہے۔ لائیو جائیں دبائیں۔', cameraPermission:'کیمرے کی اجازت نہیں ملی۔ براہ کرم کیمرہ استعمال کرنے کی اجازت دیں۔', micBusyCameraOn:'کیمرہ آن ہے، لیکن مائیک کسی اور ایپ میں مصروف ہے۔ مائیک استعمال کرنے والی دوسری ایپس بند کر کے دوبارہ کیمرہ آن دبائیں۔ ویڈیو کے ساتھ لائیو پھر بھی جا سکتے ہیں۔', viewers:'ناظرین', heart:'❤️ دل', send:'بھیجیں', writeLiveComment:'لائیو تبصرہ لکھیں', gift:'🎁 تحفہ', leave:'چھوڑیں', giftGoal:'تحفے کا ہدف (کوائنز)', setGoal:'ہدف مقرر کریں', commentsOff:'تبصرے بند', commentsOn:'تبصرے آن', editTitle:'عنوان بدلیں', pinned:'📌 پن شدہ', pin:'پن کریں', unpin:'پن ہٹائیں', muteViewer:'خاموش کریں', blockViewer:'بلاک کریں', topGifters:'بہترین تحفہ دینے والے', goal:'ہدف', coinsWord:'کوائنز', liveSummary:'لائیو کا خلاصہ', duration:'دورانیہ', totalViewers:'کل ناظرین', peakViewers:'زیادہ سے زیادہ ناظرین', heartsWord:'دل', giftsWord:'تحائف', coinsEarned:'کمائے گئے کوائنز', diamondsEarned:'کمائے گئے ہیرے', sentGift:'بھیجا', bigGiftWord:'بڑا', confirmBigGift:'{name} {coins} کوائنز میں بھیجیں؟', joinLiveFirst:'پہلے لائیو میں شامل ہوں۔', notEnoughCoins:'کوائنز کافی نہیں ہیں۔', ownLiveGift:'آپ اپنی ہی لائیو کو تحفہ نہیں بھیج سکتے۔', yourCoins:'آپ کے کوائنز', liveSetup:'اپنی لائیو ترتیب دیں', topic:'موضوع', audience:'ناظرین', everyone:'سب کے لیے', followersOnly:'صرف فالوورز', commentsWord:'تبصرے', topicChat:'گفتگو', topicFunny:'مزاحیہ', topicMusic:'موسیقی', topicQa:'سوال جواب', topicBusiness:'کاروبار', topicOther:'دیگر', titleChip1:'میرے ساتھ لائیو گفتگو کریں', titleChip2:'مجھ سے کچھ بھی پوچھیں', titleChip3:'مزاحیہ لائیو گفتگو', titleChip4:'میری لائیو میں خوش آمدید', titleChip5:'آئیں اور سلام کریں', giftsOffMsg:'اس لائیو کے لیے تحائف بند ہیں۔', match:'⚔️ مقابلہ', inviteMatch:'مقابلے کی دعوت دیں', accept:'قبول کریں', reject:'رد کریں', battleInvite:'نے آپ کو مقابلے کی دعوت دی', battleEnds:'ختم ہونے میں', winner:'فاتح', draw:'برابر', endBattle:'مقابلہ ختم کریں', joinAsGuest:'مہمان بن کر شامل ہوں', guestRequestSent:'مہمان درخواست بھیج دی گئی', guestInvite:'نے آپ کو مہمان کی دعوت دی', guests:'مہمان', removeGuest:'ہٹائیں', leaveGuest:'مہمان چھوڑیں', makeModerator:'منتظم بنائیں', moderator:'منتظم', keywordFilter:'فلٹر الفاظ (کوما سے الگ)', save:'محفوظ کریں', poll:'رائے شماری', pollQuestion:'رائے شماری کا سوال', pollOptions:'انتخاب (کوما سے الگ)', startPoll:'رائے شماری شروع کریں', endPoll:'رائے شماری ختم کریں', shareLive:'شیئر کریں', linkCopied:'لائیو لنک کاپی ہو گیا', scheduleLive:'لائیو مقرر کریں', remindMe:'یاد دلائیں', scheduledLives:'مقررہ لائیو', topViewers:'بہترین ناظرین', downloadReplay:'ریکارڈنگ ڈاؤن لوڈ کریں', question:'سوال', questions:'سوالات', videoMode:'ویڈیو', audioMode:'آڈیو', inviteGuest:'مہمان کی دعوت دیں', backgroundSong:'پس منظر گانا', noSong:'کوئی گانا نہیں', playSong:'▶ چلائیں', pauseSong:'⏸ روکیں', volume:'آواز', nowPlaying:'🎵 اب چل رہا ہے', myAudio:'📁 میری آڈیو', audioCopyright:'صرف اپنی آڈیو یا اجازت والی آڈیو چلائیں۔', tapIcon:'ٹیپ آئیکن', micOn:'🎤 مائیک آن', micOff:'🔇 مائیک بند', cameraOff:'📷 کیمرہ بند', shareWithFriends:'دوستوں کے ساتھ شیئر کریں', searchFriends:'دوست تلاش کریں', sendToFriends:'منتخب دوستوں کو بھیجیں', shareOutside:'شیئر / لنک کاپی کریں', noShareFriends:'کوئی دوست نہیں ملا۔ حریزہ کے اندر شیئر کرنے کے لیے ایک دوسرے کو فالو کریں۔', liveShared:'لائیو آپ کے دوستوں کو بھیج دی گئی ہے۔', selectFriend:'کم از کم ایک دوست منتخب کریں۔', joinLiveToShare:'شیئر کرنے کے لیے پہلے لائیو شروع کریں یا شامل ہوں۔', tapToWatchLive:'لائیو دیکھنے کے لیے ٹیپ کریں', liveInReels:'ابھی لائیو ہے', follow:'فالو کریں', requested:'درخواست بھیجی گئی', moreOptions:'مزید', liveSettingsWord:'ترتیبات', flipWord:'پلٹیں', filterWord:'فلٹر', messageWord:'پیغام', chatEmptySearch:'اس تلاش میں کوئی نہیں ملا۔', chatEmpty:'جنہیں آپ فالو کرتے ہیں، آپ کے فالوورز اور آپ کی گفتگو یہاں نظر آئے گی۔', liveOptions:'لائیو اختیارات', close:'بند کریں', addEmoji:'ایموجی شامل کریں', hostSettings:'⚙️ لائیو ترتیبات', matchGuests:'⚔️ مقابلہ اور مہمان', safetyPoll:'🛡️ حفاظت اور رائے شماری', songOptions:'🎵 گانا', guestOptions:'🎙️ مہمان اختیارات', guestSeatHost:'میزبان', guestWaiting:'دعوت بھیجی گئی… قبولیت کا انتظار', guestConnecting:'جوڑا جا رہا ہے…', guestReconnecting:'دوبارہ جوڑا جا رہا ہے…', guestConnWeak:'کنکشن کمزور ہے۔ دونوں ایک ہی وائی فائی پر آزمائیں یا نیٹ ورک بدلیں، پھر دوبارہ دعوت دیں۔', tapToHear:'🔊 آواز سننے کے لیے ٹیپ کریں', guestOnMic:'🎙️ مائیک پر ہے', guestAccepted:'آپ مہمان کے طور پر قبول ہو گئے ہیں۔ مائیک پر آنے کے لیے کیمرہ اور مائیک آن کریں۔', guestJoinMic:'مہمان بنیں', guestCameraBlocked:'کیمرہ/مائیک کی اجازت بند ہے۔ براؤزر ترتیبات میں حریزہ کے لیے کیمرہ اور مائیک کی اجازت دیں، پھر دوبارہ مہمان بنیں دبائیں۔', guestInvitedMsg:'کو دعوت بھیج دی گئی — قبولیت کا انتظار ہے۔ وہ اوپر آپ کے ساتھ نظر آئے گا۔', guestCameOnMic:'اب اوپر مائیک پر آ گیا ہے۔', walletWord:'🪙 والٹ', liveInfo:'ℹ️ لائیو معلومات', micWord:'مائیک', cameraWord:'کیمرہ', chatWord:'گفتگو', requestSeat:'درخواست', fanClubJoin:'💛 ٹیم میں شامل ہوں · 1 کوائن', fanClubJoined:'💛 ٹیم ممبر', fanClubWelcome:'💛 فین کلب ٹیم میں خوش آمدید!', fanClubTitle:'💛 فین کلب', dailyTasks:'روزانہ کام', claimWord:'حاصل کریں', claimedWord:'حاصل کر لیا ✓', taskCheckin:'روزانہ چیک ان', taskHearts:'20 دل بھیجیں', taskGift:'تحفہ بھیجیں', taskComment:'3 تبصرے کریں', taskWatch:'5 منٹ لائیو دیکھیں', membersWord:'ممبران', topMembers:'🏆 بہترین ممبران', addWord:'شامل کریں', profileViews:'پروفائل ویوز', whoViewed:'👁 کس کس نے آپ کی پروفائل دیکھی', noProfileViewers:'ابھی کسی نے آپ کی پروفائل نہیں دیکھی۔', seeAllViewers:'مزید · سب دیکھیں ({n} اور)', showLessViewers:'کم دکھائیں', viewsPeople:'{views} ویوز · {people} لوگ', fanLevel:'فین لیول {n}', levelUp:'🎉 لیول بڑھ گیا! اب آپ فین لیول {n} ہیں', liveGoal:'لائیو ہدف', roseWord:'گلاب', typeComment:'لکھیں...', notificationsTitle:'اطلاعات', followRequestsTitle:'فالو درخواستیں', blueTickRequestsTitle:'☑️ بلیو ٹک درخواستیں', wantsToFollow:'آپ کو فالو کرنا چاہتا ہے', approveWord:'منظور کریں', noNotifications:'ابھی کوئی اطلاع نہیں ہے۔', notifLikePost:'{name} نے آپ کی پوسٹ پسند کی۔', notifLikeReel:'{name} نے آپ کی ریل پسند کی۔', notifCommentPost:'{name} نے آپ کی پوسٹ پر تبصرہ کیا۔', notifCommentReel:'{name} نے آپ کی ریل پر تبصرہ کیا۔', notifCommentReply:'{name} نے آپ کے تبصرے کا جواب دیا۔', notifCommentLike:'{name} نے آپ کا تبصرہ پسند کیا۔', notifFollow:'{name} نے آپ کو فالو کرنا شروع کر دیا۔', notifFollowRequest:'{name} نے آپ کو فالو کرنے کی درخواست بھیجی۔', notifFollowAccepted:'{name} نے آپ کی فالو درخواست قبول کر لی۔', notifMessage:'{name} نے آپ کو پیغام بھیجا۔', notifCallVideo:'{name} آپ کو کال کر رہا ہے (ویڈیو)۔', notifCallAudio:'{name} آپ کو کال کر رہا ہے (آڈیو)۔', notifInviteJoinedFollowing:'{name} آپ کے دعوتی لنک سے حریزہ میں شامل ہوا اور آپ کو فالو کرنا شروع کر دیا۔', notifInviteJoinedRequested:'{name} آپ کے دعوتی لنک سے حریزہ میں شامل ہوا اور آپ کو فالو کرنے کی درخواست بھیجی۔', notifInviteMilestone:'مبارک ہو! آپ نے {count} دوستوں کو دعوت دی اور {badge} بیج حاصل کر لیا۔', notifInviteBlueTick:'مبارک ہو! آپ نے {count} دوستوں کو دعوت دی اور اب بلیو ٹک کی درخواست کے اہل ہیں۔', notifBlueApproved:'مبارک ہو! آپ کی بلیو ٹک درخواست منظور ہو گئی۔ آپ کا اکاؤنٹ اب تصدیق شدہ ہے۔', notifBlueGranted:'مبارک ہو! حریزہ نے آپ کے اکاؤنٹ کو بلیو ٹک دے دیا ہے۔ آپ کا اکاؤنٹ اب تصدیق شدہ ہے۔', notifBlueRejected:'اس بار آپ کی بلیو ٹک درخواست منظور نہیں ہوئی۔ آپ بعد میں دوبارہ درخواست دے سکتے ہیں۔', notifBlueRemoved:'حریزہ نے آپ کا بلیو ٹک ہٹا دیا ہے۔', notifBlueRequest:'{name} نے بلیو ٹک کی درخواست بھیجی۔', notifWarningOwner:'{name} کو اب {count} وارننگز مل چکی ہیں۔ مالک کے فیصلے کی ضرورت ہے۔', notifReport:'{name} نے کمیونٹی قوانین کے خلاف ایک {kind} کی رپورٹ کی۔ دیکھنے کے لیے ٹیپ کریں۔', notifKindPost:'پوسٹ', notifKindReel:'ریل', notifKindComment:'تبصرہ', notifLiveShare:'{name} نے آپ کے ساتھ ایک لائیو شیئر کی: "{title}"', notifLiveBattle:'{name} نے آپ کو لائیو مقابلے کی دعوت دی۔', notifLiveGuest:'{name} نے آپ کو اپنی لائیو میں مہمان بننے کی دعوت دی۔', notifLiveModerator:'{name} نے آپ کو اپنی لائیو کا منتظم بنا دیا۔', notifLiveScheduled:'{name} نے ایک لائیو مقرر کی: "{title}"', notifLiveReminder:'یاد دہانی: {name} کی مقررہ لائیو "{title}" اب شروع ہو رہی ہے۔', notifPostUnavailable:'یہ پوسٹ اب دستیاب نہیں ہے۔', notifLiveUnavailable:'یہ لائیو اب دستیاب نہیں ہے۔', notifJustNow:'ابھی ابھی', notifMinutesAgo:'{n} منٹ پہلے', notifHoursAgo:'{n} گھنٹے پہلے', notifDaysAgo:'{n} دن پہلے', videoUnavailable:'یہ ویڈیو ابھی نہیں چل سکتی۔ یہ پرانی ویڈیو ہے اور پرانی اسٹوریج عارضی طور پر بند ہے۔', restoreVideo:'ویڈیو دوبارہ اپ لوڈ کر کے بحال کریں', restoringVideo:'بحال ہو رہی ہے... {n}%', videoRestored:'ویڈیو بحال ہو گئی ✓', dpCoverUnavailable:'آپ کی پرانی DP / کور لوڈ نہیں ہو سکتی کیونکہ پرانی اسٹوریج عارضی طور پر بند ہے۔ براہ کرم اپنی DP اور کور دوبارہ لگائیں — نئی والی چلے گی۔', addDpAgain:'DP دوبارہ لگائیں', addCoverAgain:'کور دوبارہ لگائیں', uploadingWord:'اپ لوڈ ہو رہا ہے...', uploadDone:'اپ لوڈ مکمل ہو گیا ✓', uploadFailed:'اپ لوڈ ناکام ہو گیا', uploadCancelled:'اپ لوڈ منسوخ کر دیا گیا', cancelWord:'منسوخ کریں', retryWord:'دوبارہ کوشش کریں', publishingWord:'شائع ہو رہا ہے...', doNotClose:'مکمل ہونے تک ایپ کھلی رکھیں۔', adminStatsTitle:'👑 ایڈمن — ایپ کے اعداد', totalUsersWord:'کل صارفین', viewsWord:'ویوز', newUsersToday:'آج کے نئے صارفین', newUsers7Days:'نئے صارفین (7 دن)', totalVideosWord:'کل ویڈیوز', latestUsersWord:'تازہ ترین صارفین', joinedWord:'شامل ہوا', videoReply:'🎥 ویڈیو جواب', replyingWithVideo:'ویڈیو سے جواب دیا جا رہا ہے', viewOriginal:'اصل پوسٹ دیکھیں', notifVideoReply:'{name} نے آپ کے تبصرے کا جواب ویڈیو سے دیا۔', videoReplyNeedVideo:'ویڈیو جواب کے لیے ویڈیو لازمی ہے۔ پہلے ویڈیو منتخب کریں۔', videoReplyPublished:'ویڈیو جواب شائع ہو گیا۔' , offerTitle:'🎁 حریزہ کوائنز آفر', offerJoin:'🪙 شامل ہونے پر 10 کوائنز · دوست کو ریفر کریں: آپ کو 300 کوائنز، دوست کو 100 کوائنز', offerValue:'🪙 100 کوائنز = 10 روپے', offerPurchase:'💳 خریداری: کم از کم 500 کوائنز = 50 روپے', offerWithdraw:'💸 ودڈرال: 5000 کوائنز = 500 روپے ہونے پر، ہفتے میں ایک بار', offerFake:'🚫 جعلی/متعدد آئی ڈیز اور VPN پر کوائنز نہیں ملتے — نظام خود پہچان لیتا ہے۔', offerManual:'✅ ہر خریداری/ودڈرال دستی منظوری کے بعد مکمل ہوتا ہے۔ ایپ کے اندر ادائیگی خودکار نہیں ہے۔', walletTitle:'🪙 حریزہ والٹ', walletLoading:'والیٹ لوڈ ہو رہا ہے...', walletCoinsWord:'کوائنز', walletRecent:'حالیہ درخواستیں', walletKindDeposit:'ڈپازٹ / کوائنز خریداری (کم از کم 500 کوائنز / 50 روپے)', walletKindWithdraw:'ودڈرال (5000 کوائنز / 500 روپے، ہفتے میں ایک بار)', walletNetworkOption:'USDT صرف TRC20 (Tron) نیٹ ورک پر', signupOfferHint:'🎁 شامل ہونے پر 10 کوائنز ملیں گے۔ دوست کے دعوتی لنک سے اکاؤنٹ بنائیں تو آپ کو 100 کوائنز اور دوست کو 300 کوائنز اضافی ملیں گے۔ 100 کوائنز = 10 روپے۔ خریداری کم از کم 500 کوائنز (50 روپے)۔ ودڈرال 5000 کوائنز (500 روپے) ہونے پر، ہفتے میں ایک بار، دستی منظوری کے بعد۔ جعلی/متعدد آئی ڈیز اور VPN پر کوائنز نہیں ملتے۔', inviteShareText:'میرے ساتھ حریزہ سوشل میں شامل ہوں — اپنی دنیا سے جڑیں۔ شامل ہونے پر 10 کوائنز ملیں گے۔ میرے لنک سے اکاؤنٹ بنائیں تو مجھے 300 کوائنز اور آپ کو 100 کوائنز اضافی ملیں گے۔ 100 کوائنز = 10 روپے۔ ودڈرال 5000 کوائنز (500 روپے) پر، ہفتے میں ایک بار۔ یہاں اکاؤنٹ بنائیں: ', inviteBannerText:' نے آپ کو حریزہ سوشل کی دعوت دی ہے — شامل ہونے پر 10 کوائنز، اور ریفر پر آپ کو 100 کوائنز اور دعوت دینے والے کو 300 کوائنز اضافی ملیں گے۔ 100 کوائنز = 10 روپے۔ ودڈرال 5000 کوائنز (500 روپے) ہونے پر، ہفتے میں ایک بار، دستی منظوری کے بعد۔', inviteRewardsTitle:'🎁 دعوتی انعامات — دوستوں کو ریفر کریں اور کوائنز کمائیں', inviteRewardsBody:'🪙 شامل ہونے پر 10 کوائنز۔ ہر دوست کے ریفر سے شامل ہونے پر آپ کو 300 کوائنز اور دوست کو 100 کوائنز اضافی۔ 100 کوائنز = 10 روپے۔ خریداری کم از کم 500 کوائنز (50 روپے)۔ ودڈرال 5000 کوائنز (500 روپے) ہونے پر، ہفتے میں ایک بار، دستی منظوری کے بعد۔ جعلی/متعدد آئی ڈیز اور VPN پر کوائنز نہیں ملتے — ایک نیٹ ورک/IP اور ایک ڈیوائس سے صرف پہلی آئی ڈی کو کوائنز ملتے ہیں، نظام خود پہچان لیتا ہے۔', inviteEarned:'ریفر سے کمائے گئے: ', noBadgeYet:'ابھی کوئی بیج نہیں', invitesWord:'دعوتیں', inviteMoreFor:' مزید برائے ', highestBadge:' — سب سے بڑا بیج حاصل کر لیا', badgesWord:'بیجز', noInvitesYet:'ابھی کوئی دعوت نہیں۔ اپنا لنک شیئر کریں اور پہلے بہترین دعوت دینے والے بنیں۔', topInvitersFail:'بہترین دعوت دینے والے لوڈ نہیں ہو سکے۔', signupJoinCoins:'شامل ہونے کی آفر: آپ کو 10 کوائنز مل گئے۔', signupReferCoins:' ریفر آفر: آپ کو 100 کوائنز اور آپ کے دوست کو 300 کوائنز اضافی مل گئے۔', accountCreated:'اکاؤنٹ بن گیا۔ 🎉 ', coinValueLine:' 100 کوائنز = 10 روپے۔ ودڈرال 5000 کوائنز (500 روپے) پر، ہفتے میں ایک بار، دستی منظوری کے بعد۔', recoveryCodeLine:'آپ کا ریکوری کوڈ ہے: ', recoverySaveLine:'\nاسے محفوظ جگہ لکھ لیں۔ پاس ورڈ ری سیٹ کے لیے یہی کوڈ لگے گا۔', serverNoReply:'سرور جواب نہیں دے رہا۔ دوبارہ کوشش کریں۔', selectMediaOnly:'براہ کرم صرف تصویر، ویڈیو یا گانا منتخب کریں۔', pictureSelectedSong:'تصویر منتخب ہو گئی۔ چاہیں تو اب گانا بھی منتخب کر لیں، پورا گانا تصویر کے ساتھ لگے گا۔', fileReadFail:'فائل پڑھی نہیں جا سکی۔', selectPicVideoWithSong:'ایپ گانے کے ساتھ تصویر یا ویڈیو بھی منتخب کریں۔', noSongCategory:'اس زمرے میں ابھی کوئی گانا نہیں۔ پہلے گانا اپ لوڈ کر کے زمرہ اور البم لکھیں، پھر وہ یہاں ایپ گانوں میں آ جائے گا۔', appSongSelected:'ایپ گانا منتخب ہو گیا۔ اب تصویر یا ویڈیو منتخب کر کے پوسٹ کریں۔', draftSaved:'ڈرافٹ محفوظ ہو گیا (اس ڈیوائس پر)۔', noDraft:'کوئی ڈرافٹ محفوظ نہیں ہے۔', draftLoaded:'ڈرافٹ لوڈ ہو گیا۔ ترمیم کر کے شائع کریں۔', draftLoadFail:'ڈرافٹ لوڈ نہیں ہو سکا۔', reportPostConfirm:'اس پوسٹ کی رپورٹ بھیجیں؟', deletePostConfirm:'یہ پوسٹ حذف کر دیں؟ یہ واپس نہیں آئے گی۔', cameraPermFail:'کیمرے کی اجازت نہیں ملی۔ براؤزر/ایپ ترتیبات میں کیمرہ کی اجازت دیں۔', cameraAllowed:'کیمرہ کی اجازت مل گئی ✅ گیلری کے لیے بنائیں میں تصویر/ویڈیو منتخب کریں، براؤزر وہاں اجازت مانگے گا۔', cameraMicAllowFail:'کیمرہ کی اجازت نہیں ملی۔ براؤزر/ایپ ترتیبات میں کیمرہ اور مائیک کی اجازت دیں۔', joinGroupFirst:'پہلے گروپ میں شامل ہوں، پھر پوسٹ کریں۔', noSavedPosts:'ابھی کوئی محفوظ پوسٹ نہیں۔', flaggedSignups:'🚫 نشان زدہ سائن اپ (کوائنز رکے ہوئے)', flaggedWord:'🚫 نشان زدہ (جعلی/VPN)', postsLoadFail:'پوسٹس لوڈ نہیں ہوئیں: ', profileRefreshFail:'پروفائل تازہ نہیں ہو سکی: ', installIos:'آئی فون/آئی پیڈ پر ایپ انسٹال کرنے کے لیے سفاری میں شیئر بٹن دبائیں، پھر "ہوم اسکرین پر شامل کریں" منتخب کریں۔', installAndroid:'ایپ انسٹال کرنے کے لیے براؤزر مینو (⋮) میں "ایپ انسٹال کریں" یا "ہوم اسکرین پر شامل کریں" منتخب کریں۔', confirmTapAgain:'پکا؟ دوبارہ دبائیں', depositWord:'ڈپازٹ', withdrawalWord:'ودڈرال', bankAnyLabel:'بینک (کوئی بھی بینک)', downloadHint:'حریزہ سوشل اپنے موبائل یا کمپیوٹر پر انسٹال کریں۔', inviteFriendsWord:'🎁 دوستوں کو دعوت دیں', createGroupWord:'👥 گروپ بنائیں', addStatusWord:'⭕ اسٹیٹس شامل کریں', settingsWord:'⚙️ ترتیبات', createPostWord:'➕ پوسٹ بنائیں' , messagesNav:'پیغامات', groupsLoading:'گروپس لوڈ ہو رہے ہیں...', songSearchPlaceholder:'گانا، البم یا گلوکار تلاش کریں', oneAccountHint:'ایک موبائل نمبر پر ایک اکاؤنٹ اور ایک ای میل پر ایک اکاؤنٹ۔', publicGroups:'👥 عوامی گروپس', allGroups:'تمام گروپس', harizaSongs:'🎵 حریزہ گانے', songsHint:'تصویر یا ویڈیو پر ایپ گانا لگائیں۔ نعت، ہندی، پاکستانی، اردو، پنجابی، پشتو، سندھی اور امریکی گانے۔', exploreSongs:'گانے دریافت کریں', connectWorldHint:'اپنی دنیا سے جڑیں۔ تصاویر، ویڈیوز، گانے، اسٹیٹس اور گروپس سب کے ساتھ شیئر کریں۔', inviteModalHint:'اپنا ذاتی دعوتی لنک شیئر کریں۔ جب دوست آپ کے لنک سے اکاؤنٹ بنائے گا تو وہ خودکار طور پر آپ کو فالو کرے گا اور آپ کو اطلاع ملے گی۔', yourInviteLink:'آپ کا دعوتی لنک', copyLink:'📋 لنک کاپی کریں', shareWord:'↗ شیئر کریں', topInviters:'🏆 بہترین دعوت دینے والے', loadingTopInviters:'بہترین دعوت دینے والے لوڈ ہو رہے ہیں...' },
  ar: { login: 'تسجيل الدخول', signup: 'إنشاء حساب', downloadApp: '⬇ تنزيل التطبيق', home: 'الرئيسية', explore: 'استكشاف', create: 'إنشاء', reels: 'ريلز', moreWord: 'المزيد', lessWord: 'أقل', profile: 'الملف الشخصي', post: 'نشر', posts: 'المنشورات', allWord:'الكل', videosWord:'الفيديوهات', noPostsYet:'لا توجد منشورات بعد.', noVideosYet:'لا توجد فيديوهات بعد.', followers: 'المتابِعون', following: 'أتابع', saveProfile: 'حفظ الملف', security: 'الأمان', changePassword: 'تغيير كلمة المرور', logout: 'تسجيل الخروج', deleteAccount: 'حذف الحساب', communityRules:'🛡️ قواعد المجتمع', rulesNoAbuse:'لا لغة مسيئة.', rulesNoWrong:'لا محتوى خاطئ أو ضار.', rulesRespect:'احترم الجميع. لا كراهية ولا محتوى فاحش ولا رسائل مزعجة ولا احتيال.', rulesAutoDelete:'تُحذف التعليقات والمنشورات المسيئة تلقائيًا ويتلقى الحساب تحذيرًا.', rulesStrikes:'التحذير 1: تحذير فقط. التحذير 2: تقييد 24 ساعة. التحذير 3: تقييد 7 أيام من النشر والتعليق.', rulesReport:'هل رأيت محتوى خاطئًا؟ أبلغ عنه. يراجع الفريق الرسمي البلاغات ويمكنه حذف المحتوى وتحذير الحساب.', warningStatus:'تحذيراتك', noWarnings:'لا تحذيرات. حافظ على النظافة!', restrictedUntil:'مقيّد حتى', modRemovedComment:'تم حذف تعليقك لأنه يخالف قواعد مجتمع حريزة.', modRemovedPost:'تم حذف منشورك لأنه يخالف قواعد مجتمع حريزة.', modRemovedStatus:'تم حذف حالتك لأنها تخالف قواعد مجتمع حريزة.', statusTextBtn:'✍️ نص', statusWriteText:'✍️ اكتب نصًا على حالتك', statusTextPlaceholder:'اكتب نص حالتك...', statusPreviewHint:'اكتب النص أعلاه، أو اختر صورة / فيديو — سيظهر نصك هنا في المعاينة', statusYourText:'نصك', statusTextStyle:'نمط النص', statusStyleBold:'عريض', statusStyleNoBorder:'بدون إطار', statusStyleShadow:'ظل', statusStyleOutline:'حدود خارجية', statusStyleBox:'خلفية خفيفة خلف النص (صندوق)', statusTextColour:'لون النص', statusBgColour:'لون الخلفية', mentionHint:'اذكر الأشخاص باستخدام @username', mentionNoResults:'لم يتم العثور على أشخاص', mentionPeople:'اذكر الأشخاص', modWarningOf:'التحذير {n} من 3.', modRestricted:'حسابك مقيّد بسبب تحذيرات قواعد المجتمع. لا يمكنك النشر أو التعليق حتى {date}.', reportsTitle:'⚠️ بلاغات المحتوى', deleteWarn:'حذف + تحذير', dismissReport:'رفض البلاغ', live:'🔴 مباشر', coins:'🪙 العملات', balance:'الرصيد', depositWithdraw:'إيداع / سحب', walletKindLabel:'إيداع أو سحب', walletMethodLabel:'طريقة الدفع', walletCoinsLabel:'العملات (100 عملة = 10 روبية)', walletSubmit:'إرسال الطلب', walletTilesTitle:'اختر باقة العملات', walletFreeCoins:'عملات مجانية', walletBonusWord:'مكافأة', walletTotalWord:'المجموع', walletTileHint:'اضغط على باقة، ثم اختر طريقة الدفع.', walletManualHint:'الموافقة اليدوية مطلوبة. تضاف عملات الإيداع بعد تحقق المشرف من الدفع وموافقته. الحد الأدنى للسحب 5000 عملة، وتُحجز العملات عند الطلب وتعود عند الرفض. الرقم/الحساب الخاطئ مسؤولية المستخدم.', walletDepositTo:'أرسل الدفع إلى', walletNumberSoon:'الرقم قريباً', walletAddressSoon:'العنوان قريباً', walletNameWord:'الاسم', walletNetworkWord:'الشبكة', walletBinanceWarn:'تحذير: أرسل فقط على الشبكة المعروضة. الإرسال على شبكة خاطئة قد يضيّع أموالك نهائياً.', walletQrScan:'امسح رمز QR أو انسخ العنوان أدناه', walletCopyAddress:'نسخ العنوان', walletCopied:'تم نسخ العنوان!', walletYourSender:'رقمك/حسابك المرسل', walletYourReceiver:'رقمك/حسابك لاستلام السحب', walletTxnPlaceholder:'معرف المعاملة / الهاش', walletTitlePlaceholder:'الاسم على الحساب', walletStatusPending:'بانتظار الموافقة', walletStatusApproved:'تمت الموافقة', walletStatusPaid:'تم الدفع', walletStatusRejected:'مرفوض', walletNoRequests:'لا يوجد طلب إيداع/سحب بعد.', adminWalletTitle:'💳 طلبات الإيداع / السحب', adminWalletPending:'قيد الانتظار', adminWalletRecent:'قرارات حديثة', adminWalletNone:'لا يوجد طلب قيد الانتظار.', approveWord:'موافقة', rejectWord:'رفض', liveTitle:'عنوان البث المباشر', liveFilter:'فلتر البث', cameraOn:'📷 تشغيل الكاميرا', goLive:'🔴 بدء البث', endLive:'⏹ إنهاء البث', flip:'🔄 قلب الكاميرا', liveRule:'يحصل أول 500 مستخدم على بث مباشر مجاني مدى الحياة. ويُفتح البث للمستخدمين الآخرين عند 1,000 متابِع.', liveNow:'🔴 مباشر الآن', watchLive:'مشاهدة البث', noLive:'لا يوجد بث مباشر الآن.', youAreLive:'أنت الآن في بث مباشر.', liveEnded:'انتهى البث المباشر.', cameraReady:'الكاميرا تعمل. اضغط بدء البث.', cameraPermission:'لم يتم منح إذن الكاميرا. يرجى السماح باستخدام الكاميرا.', micBusyCameraOn:'الكاميرا تعمل، لكن الميكروفون مشغول في تطبيق آخر. أغلق التطبيقات الأخرى التي تستخدم الميكروفون ثم اضغط تشغيل الكاميرا مرة أخرى. يمكنك بدء البث بالفيديو.', viewers:'مشاهد', heart:'❤️ قلب', send:'إرسال', writeLiveComment:'اكتب تعليقًا مباشرًا', gift:'🎁 هدية', leave:'مغادرة', giftGoal:'هدف الهدايا (عملات)', setGoal:'تعيين الهدف', commentsOff:'إيقاف التعليقات', commentsOn:'تشغيل التعليقات', editTitle:'تعديل العنوان', pinned:'📌 مثبّت', pin:'تثبيت', unpin:'إلغاء التثبيت', muteViewer:'كتم', blockViewer:'حظر', topGifters:'أفضل المهدين', goal:'الهدف', coinsWord:'عملات', liveSummary:'ملخص البث', duration:'المدة', totalViewers:'إجمالي المشاهدين', peakViewers:'ذروة المشاهدين', heartsWord:'القلوب', giftsWord:'الهدايا', coinsEarned:'العملات المكتسبة', diamondsEarned:'الألماس المكتسب', sentGift:'أرسل', bigGiftWord:'كبير', confirmBigGift:'إرسال {name} مقابل {coins} عملة؟', joinLiveFirst:'انضم إلى بث مباشر أولًا.', notEnoughCoins:'العملات غير كافية.', ownLiveGift:'لا يمكنك إرسال هدية إلى بثك المباشر.', yourCoins:'عملاتك', liveSetup:'إعداد البث المباشر', topic:'الموضوع', audience:'الجمهور', everyone:'الجميع', followersOnly:'المتابِعون فقط', commentsWord:'التعليقات', topicChat:'دردشة', topicFunny:'مضحك', topicMusic:'موسيقى', topicQa:'أسئلة وأجوبة', topicBusiness:'أعمال', topicOther:'أخرى', titleChip1:'تحدث معي مباشرة', titleChip2:'اسألني أي شيء', titleChip3:'دردشة مباشرة مضحكة', titleChip4:'مرحبًا بكم في بثي المباشر', titleChip5:'تعالوا وقولوا مرحبًا', giftsOffMsg:'الهدايا متوقفة في هذا البث المباشر.', match:'⚔️ مباراة', inviteMatch:'دعوة إلى مباراة', accept:'قبول', reject:'رفض', battleInvite:'دعاك إلى مباراة', battleEnds:'ينتهي خلال', winner:'الفائز', draw:'تعادل', endBattle:'إنهاء المباراة', joinAsGuest:'الانضمام كضيف', guestRequestSent:'تم إرسال طلب الضيف', guestInvite:'دعاك كضيف', guests:'الضيوف', removeGuest:'إزالة', leaveGuest:'مغادرة كضيف', makeModerator:'تعيين مشرف', moderator:'مشرف', keywordFilter:'الكلمات المحظورة (مفصولة بفواصل)', save:'حفظ', poll:'استطلاع', pollQuestion:'سؤال الاستطلاع', pollOptions:'الخيارات (مفصولة بفواصل)', startPoll:'بدء الاستطلاع', endPoll:'إنهاء الاستطلاع', shareLive:'مشاركة', linkCopied:'تم نسخ رابط البث', scheduleLive:'جدولة البث', remindMe:'ذكّرني', scheduledLives:'البثوث المجدولة', topViewers:'أفضل المشاهدين', downloadReplay:'تنزيل التسجيل', question:'سؤال', questions:'الأسئلة', videoMode:'فيديو', audioMode:'صوت', inviteGuest:'دعوة ضيف', backgroundSong:'أغنية الخلفية', noSong:'بدون أغنية', playSong:'▶ تشغيل', pauseSong:'⏸ إيقاف', volume:'الصوت', nowPlaying:'🎵 يُشغَّل الآن', myAudio:'📁 الصوت الخاص بي', audioCopyright:'شغّل صوتك الخاص فقط أو الصوت الذي لديك إذن باستخدامه.', tapIcon:'أيقونة النقر', micOn:'🎤 الميكروفون يعمل', micOff:'🔇 الميكروفون متوقف', cameraOff:'📷 الكاميرا متوقفة', shareWithFriends:'المشاركة مع الأصدقاء', searchFriends:'ابحث عن الأصدقاء', sendToFriends:'إرسال إلى الأصدقاء المحددين', shareOutside:'مشاركة / نسخ الرابط', noShareFriends:'لم يتم العثور على أصدقاء. تابعوا بعضكم للمشاركة داخل حريزة.', liveShared:'تمت مشاركة البث مع أصدقائك.', selectFriend:'اختر صديقًا واحدًا على الأقل.', joinLiveToShare:'ابدأ بثًا أو انضم إليه أولًا للمشاركة.', tapToWatchLive:'انقر لمشاهدة البث المباشر', liveInReels:'في بث مباشر الآن', follow:'متابعة', requested:'تم إرسال الطلب', moreOptions:'المزيد', liveSettingsWord:'الإعدادات', flipWord:'قلب', filterWord:'فلتر', messageWord:'رسالة', chatEmptySearch:'لم يتم العثور على أشخاص لهذا البحث.', chatEmpty:'سيظهر هنا من تتابعهم ومتابعوك ومحادثاتك.', liveOptions:'خيارات البث المباشر', close:'إغلاق', addEmoji:'إضافة رمز تعبيري', hostSettings:'⚙️ إعدادات البث المباشر', matchGuests:'⚔️ المباراة والضيوف', safetyPoll:'🛡️ السلامة والاستطلاع', songOptions:'🎵 الأغنية', guestOptions:'🎙️ خيارات الضيف', guestSeatHost:'المضيف', guestWaiting:'تمت الدعوة… بانتظار القبول', guestConnecting:'جارٍ الاتصال…', guestReconnecting:'جارٍ إعادة الاتصال…', guestConnWeak:'الاتصال ضعيف. جرّبا نفس شبكة الواي فاي أو غيّرا الشبكة ثم أعيدا الدعوة.', tapToHear:'🔊 انقر لسماع الصوت', guestOnMic:'🎙️ على الميكروفون', guestAccepted:'تم قبولك كضيف. شغّل الكاميرا والميكروفون للصعود على الميكروفون.', guestJoinMic:'الانضمام كضيف', guestCameraBlocked:'تم حظر إذن الكاميرا/الميكروفون. اسمح بالكاميرا والميكروفون لحريزة في إعدادات المتصفح، ثم اضغط الانضمام كضيف مرة أخرى.', guestInvitedMsg:'تمت دعوته — بانتظار القبول. سيظهر في الأعلى معك.', guestCameOnMic:'الآن على الميكروفون في الأعلى.', walletWord:'🪙 المحفظة', liveInfo:'ℹ️ معلومات البث المباشر', micWord:'الميكروفون', cameraWord:'الكاميرا', chatWord:'الدردشة', requestSeat:'طلب', fanClubJoin:'💛 انضم للفريق · عملة واحدة', fanClubJoined:'💛 عضو الفريق', fanClubWelcome:'💛 مرحبًا بك في فريق نادي المعجبين!', fanClubTitle:'💛 نادي المعجبين', dailyTasks:'المهام اليومية', claimWord:'استلام', claimedWord:'تم الاستلام ✓', taskCheckin:'تسجيل الحضور اليومي', taskHearts:'أرسل 20 قلبًا', taskGift:'أرسل هدية', taskComment:'علّق 3 مرات', taskWatch:'شاهد البث 5 دقائق', membersWord:'الأعضاء', topMembers:'🏆 أفضل الأعضاء', addWord:'إضافة', profileViews:'مشاهدات الملف', whoViewed:'👁 من شاهد ملفك الشخصي', noProfileViewers:'لم يشاهد أحد ملفك بعد.', seeAllViewers:'المزيد · عرض الكل ({n} آخرين)', showLessViewers:'عرض أقل', viewsPeople:'{views} مشاهدة · {people} أشخاص', fanLevel:'مستوى المعجب {n}', levelUp:'🎉 ارتفع مستواك! أنت الآن معجب مستوى {n}', liveGoal:'هدف البث', roseWord:'وردة', typeComment:'اكتب...', notificationsTitle:'الإشعارات', followRequestsTitle:'طلبات المتابعة', blueTickRequestsTitle:'☑️ طلبات العلامة الزرقاء', wantsToFollow:'يريد متابعتك', approveWord:'موافقة', noNotifications:'لا توجد إشعارات بعد.', notifLikePost:'أعجب {name} بمنشورك.', notifLikeReel:'أعجب {name} بريلك.', notifCommentPost:'علّق {name} على منشورك.', notifCommentReel:'علّق {name} على ريلك.', notifCommentReply:'ردّ {name} على تعليقك.', notifCommentLike:'أعجب {name} بتعليقك.', notifFollow:'بدأ {name} في متابعتك.', notifFollowRequest:'طلب {name} متابعتك.', notifFollowAccepted:'قبل {name} طلب متابعتك.', notifMessage:'أرسل لك {name} رسالة.', notifCallVideo:'{name} يتصل بك (فيديو).', notifCallAudio:'{name} يتصل بك (صوت).', notifInviteJoinedFollowing:'انضم {name} إلى حريزة باستخدام رابط دعوتك وبدأ في متابعتك.', notifInviteJoinedRequested:'انضم {name} إلى حريزة باستخدام رابط دعوتك وطلب متابعتك.', notifInviteMilestone:'مبارك! دعوت {count} من الأصدقاء وحصلت على شارة {badge}.', notifInviteBlueTick:'مبارك! دعوت {count} من الأصدقاء وأصبحت مؤهلًا لطلب العلامة الزرقاء.', notifBlueApproved:'مبارك! تمت الموافقة على طلب العلامة الزرقاء. حسابك الآن موثّق.', notifBlueGranted:'مبارك! منحتك حريزة العلامة الزرقاء. حسابك الآن موثّق.', notifBlueRejected:'لم تتم الموافقة على طلب العلامة الزرقاء هذه المرة. يمكنك الطلب مرة أخرى لاحقًا.', notifBlueRemoved:'أزالت حريزة العلامة الزرقاء من حسابك.', notifBlueRequest:'طلب {name} العلامة الزرقاء.', notifWarningOwner:'لدى {name} الآن {count} تحذيرات. يلزم قرار المالك.', notifReport:'أبلغ {name} عن {kind} لمخالفة قواعد المجتمع. انقر للمراجعة.', notifKindPost:'منشور', notifKindReel:'ريل', notifKindComment:'تعليق', notifLiveShare:'شارك {name} بثًا مباشرًا معك: "{title}"', notifLiveBattle:'دعاك {name} إلى مباراة بث مباشر.', notifLiveGuest:'دعاك {name} للانضمام إلى بثه المباشر كضيف.', notifLiveModerator:'جعلك {name} مشرفًا في بثه المباشر.', notifLiveScheduled:'جدول {name} بثًا مباشرًا: "{title}"', notifLiveReminder:'تذكير: بث {name} المجدول "{title}" يبدأ الآن.', notifPostUnavailable:'هذا المنشور لم يعد متاحًا.', notifLiveUnavailable:'هذا البث المباشر لم يعد متاحًا.', notifJustNow:'الآن', notifMinutesAgo:'قبل {n} دقيقة', notifHoursAgo:'قبل {n} ساعة', notifDaysAgo:'قبل {n} يوم', videoUnavailable:'لا يمكن تشغيل هذا الفيديو الآن. إنه فيديو قديم والتخزين القديم محظور مؤقتًا.', restoreVideo:'أعد رفع هذا الفيديو لاستعادته', restoringVideo:'جارٍ الاستعادة... {n}%', videoRestored:'تمت استعادة الفيديو ✓', dpCoverUnavailable:'لا يمكن تحميل صورتك الشخصية / الغلاف القديم لأن التخزين القديم محظور مؤقتًا. يرجى إضافة صورتك والغلاف من جديد — الجديد سيعمل.', addDpAgain:'إضافة الصورة من جديد', addCoverAgain:'إضافة الغلاف من جديد', uploadingWord:'جارٍ الرفع...', uploadDone:'اكتمل الرفع ✓', uploadFailed:'فشل الرفع', uploadCancelled:'تم إلغاء الرفع', cancelWord:'إلغاء', retryWord:'إعادة المحاولة', publishingWord:'جارٍ النشر...', doNotClose:'يرجى إبقاء التطبيق مفتوحًا حتى ينتهي.', adminStatsTitle:'👑 المشرف — إحصائيات التطبيق', totalUsersWord:'إجمالي المستخدمين', viewsWord:'مشاهدة', newUsersToday:'مستخدمون جدد اليوم', newUsers7Days:'مستخدمون جدد (7 أيام)', totalVideosWord:'إجمالي الفيديوهات', latestUsersWord:'أحدث المستخدمين', joinedWord:'انضم', videoReply:'🎥 رد بالفيديو', replyingWithVideo:'الرد بفيديو على', viewOriginal:'عرض المنشور الأصلي', notifVideoReply:'ردّ {name} على تعليقك بفيديو.', videoReplyNeedVideo:'الرد بالفيديو يحتاج إلى فيديو. اختر فيديو أولًا.', videoReplyPublished:'تم نشر الرد بالفيديو.' , offerTitle:'🎁 عرض عملات حريزة', offerJoin:'🪙 10 عملات عند الانضمام · ادعُ صديقًا: تحصل على 300 عملة ويحصل صديقك على 100 عملة', offerValue:'🪙 100 عملة = 10 روبية', offerPurchase:'💳 الشراء: الحد الأدنى 500 عملة = 50 روبية', offerWithdraw:'💸 السحب: عند 5000 عملة = 500 روبية، مرة واحدة في الأسبوع', offerFake:'🚫 الحسابات الوهمية/المتعددة والـVPN لا تحصل على عملات — النظام يكتشفها تلقائيًا.', offerManual:'✅ يتم كل شراء/سحب بعد الموافقة اليدوية. الدفع ليس تلقائيًا داخل التطبيق.', walletTitle:'🪙 محفظة حريزة', walletLoading:'جارٍ تحميل المحفظة...', walletCoinsWord:'العملات', walletRecent:'الطلبات الأخيرة', walletKindDeposit:'إيداع / شراء عملات (الحد الأدنى 500 عملة / 50 روبية)', walletKindWithdraw:'سحب (5000 عملة / 500 روبية، مرة في الأسبوع)', walletNetworkOption:'USDT فقط على شبكة TRC20 (Tron)', signupOfferHint:'🎁 احصل على 10 عملات عند الانضمام. إذا أنشأت حسابك من رابط دعوة صديق، تحصل على 100 عملة ويحصل صديقك على 300 عملة إضافية. 100 عملة = 10 روبية. الشراء بحد أدنى 500 عملة (50 روبية). السحب عند 5000 عملة (500 روبية)، مرة في الأسبوع، بعد الموافقة اليدوية. الحسابات الوهمية/المتعددة والـVPN لا تحصل على عملات.', inviteShareText:'انضم إليّ في حريزة سوشيال — تواصل مع عالمك. احصل على 10 عملات عند الانضمام. أنشئ حسابك من رابطي وأحصل على 300 عملة وتحصل على 100 عملة إضافية. 100 عملة = 10 روبية. السحب عند 5000 عملة (500 روبية)، مرة في الأسبوع. أنشئ حسابك هنا: ', inviteBannerText:' دعاك إلى حريزة سوشيال — 10 عملات عند الانضمام، وعند الإحالة تحصل على 100 عملة ويحصل الداعي على 300 عملة إضافية. 100 عملة = 10 روبية. السحب عند 5000 عملة (500 روبية)، مرة في الأسبوع، بعد الموافقة اليدوية.', inviteRewardsTitle:'🎁 مكافآت الدعوة — ادعُ الأصدقاء واكسب العملات', inviteRewardsBody:'🪙 10 عملات عند الانضمام. عن كل صديق ينضم بالإحالة تحصل على 300 عملة ويحصل صديقك على 100 عملة إضافية. 100 عملة = 10 روبية. الشراء بحد أدنى 500 عملة (50 روبية). السحب عند 5000 عملة (500 روبية)، مرة في الأسبوع، بعد الموافقة اليدوية. الحسابات الوهمية/المتعددة والـVPN لا تحصل على عملات — الحساب الأول فقط على شبكة/IP واحد وجهاز واحد يحصل على العملات، والنظام يكتشف ذلك تلقائيًا.', inviteEarned:'المكتسب من الإحالات: ', noBadgeYet:'لا شارة بعد', invitesWord:'دعوات', inviteMoreFor:' أخرى للحصول على ', highestBadge:' — حصلت على أعلى شارة', badgesWord:'الشارات', noInvitesYet:'لا دعوات بعد. شارك رابطك وكن أول أفضل داعٍ.', topInvitersFail:'تعذّر تحميل أفضل الداعين.', signupJoinCoins:'عرض الانضمام: حصلت على 10 عملات.', signupReferCoins:' عرض الإحالة: حصلت على 100 عملة وحصل صديقك على 300 عملة إضافية.', accountCreated:'تم إنشاء الحساب. 🎉 ', coinValueLine:' 100 عملة = 10 روبية. السحب عند 5000 عملة (500 روبية)، مرة في الأسبوع، بعد الموافقة اليدوية.', recoveryCodeLine:'رمز الاسترداد الخاص بك هو: ', recoverySaveLine:'\nاكتبه في مكان آمن. ستحتاج هذا الرمز لإعادة تعيين كلمة المرور.', serverNoReply:'الخادم لا يستجيب. حاول مرة أخرى.', selectMediaOnly:'يرجى اختيار صورة أو فيديو أو أغنية فقط.', pictureSelectedSong:'تم اختيار الصورة. يمكنك الآن اختيار أغنية أيضًا؛ ستعمل الأغنية كاملة مع الصورة.', fileReadFail:'تعذّرت قراءة الملف.', selectPicVideoWithSong:'يرجى اختيار صورة أو فيديو أيضًا مع أغنية التطبيق.', noSongCategory:'لا توجد أغنية في هذه الفئة بعد. ارفع أغنية أولًا واكتب فئتها وألبومها، ثم ستظهر هنا في أغاني التطبيق.', appSongSelected:'تم اختيار أغنية التطبيق. الآن اختر صورة أو فيديو وانشر.', draftSaved:'تم حفظ المسودة (على هذا الجهاز).', noDraft:'لا توجد مسودة محفوظة.', draftLoaded:'تم تحميل المسودة. عدّلها وانشر.', draftLoadFail:'تعذّر تحميل المسودة.', reportPostConfirm:'الإبلاغ عن هذا المنشور؟', deletePostConfirm:'حذف هذا المنشور؟ لن يعود.', cameraPermFail:'لم يتم منح إذن الكاميرا. اسمح بالكاميرا في إعدادات المتصفح/التطبيق.', cameraAllowed:'تم السماح بالكاميرا ✅ للمعرض، اختر صورة/فيديو في الإنشاء؛ سيطلب المتصفح الإذن هناك.', cameraMicAllowFail:'لم يتم السماح بالكاميرا. اسمح بالكاميرا والميكروفون في إعدادات المتصفح/التطبيق.', joinGroupFirst:'انضم إلى المجموعة أولًا، ثم انشر.', noSavedPosts:'لا توجد منشورات محفوظة بعد.', flaggedSignups:'🚫 تسجيلات مُبلَّغ عنها (عملات موقوفة)', flaggedWord:'🚫 مُبلَّغ (وهمي/VPN)', postsLoadFail:'تعذّر تحميل المنشورات: ', profileRefreshFail:'تعذّر تحديث الملف: ', installIos:'لتثبيت التطبيق على iPhone/iPad، اضغط زر المشاركة في Safari ثم اختر "إضافة إلى الشاشة الرئيسية".', installAndroid:'لتثبيت التطبيق، اختر "تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية" من قائمة المتصفح (⋮).', confirmTapAgain:'هل أنت متأكد؟ اضغط مرة أخرى', depositWord:'إيداع', withdrawalWord:'سحب', bankAnyLabel:'بنك (أي بنك)', downloadHint:'ثبّت حريزة سوشيال على هاتفك أو حاسوبك.', inviteFriendsWord:'🎁 ادعُ الأصدقاء', createGroupWord:'👥 إنشاء مجموعة', addStatusWord:'⭕ إضافة حالة', settingsWord:'⚙️ الإعدادات', createPostWord:'➕ إنشاء منشور' , messagesNav:'الرسائل', groupsLoading:'جارٍ تحميل المجموعات...', songSearchPlaceholder:'ابحث عن أغنية أو ألبوم أو مغنٍ', oneAccountHint:'حساب واحد لكل رقم هاتف وحساب واحد لكل بريد إلكتروني.', publicGroups:'👥 مجموعات عامة', allGroups:'كل المجموعات', harizaSongs:'🎵 أغاني حريزة', songsHint:'أضف أغنية من التطبيق إلى صورة أو فيديو. أغانٍ نعت وهندية وباكستانية وأردية وبنجابية وبشتوية وسندية وأمريكية.', exploreSongs:'استكشف الأغاني', connectWorldHint:'تواصل مع عالمك. شارك الصور والفيديوهات والأغاني والحالات والمجموعات مع الجميع.', inviteModalHint:'شارك رابط دعوتك الشخصي. عندما ينشئ صديق حسابًا برابطك، سيتابعك تلقائيًا وستصلك إشعار.', yourInviteLink:'رابط دعوتك', copyLink:'📋 نسخ الرابط', shareWord:'↗ مشاركة', topInviters:'🏆 أفضل الداعين', loadingTopInviters:'جارٍ تحميل أفضل الداعين...' },
};
// v121 header labels en/ur/ar
Object.assign(I18N.en,{headerNotifications:'Notifications',headerGroups:'Groups',headerWallet:'Wallet',headerLive:'Live'});
Object.assign(I18N.ur,{headerNotifications:'اطلاعات',headerGroups:'گروپس',headerWallet:'والیٹ',headerLive:'لائیو'});
Object.assign(I18N.ar,{headerNotifications:'الإشعارات',headerGroups:'المجموعات',headerWallet:'المحفظة',headerLive:'مباشر'});
// v124 Admin coins (owner only) labels en/ur/ar
Object.assign(I18N.en,{adminCoinsTitle:'🪙 Admin Coins',adminCoinsHint:'Only the owner sees this. Add or remove coins for any username, including @harizasocial and @muhammadharis. Every change is saved in the audit record and the user gets a notification.',adminCoinsUsername:'Username',adminCoinsAction:'Add or Remove',adminCoinsAdd:'➕ Add coins',adminCoinsRemove:'➖ Remove coins',adminCoinsAmount:'Coins',adminCoinsReason:'Reason',adminCoinsReasonPh:'Reason (required)',adminCoinsSubmit:'Apply coin change',adminCoinsRecent:'Recent coin changes',adminCoinsNone:'No coin change yet.',adminCoinsBalance:'Balance',adminCoinsBy:'by',adminCoinsAddedWord:'added',adminCoinsRemovedWord:'removed',adminCoinsConfirmSummary:'{action} {coins} coins {dir} @{username}? Tap again to confirm.',adminCoinsToWord:'to',adminCoinsFromWord:'from'});
Object.assign(I18N.ur,{adminCoinsTitle:'🪙 ایڈمن کوائنز',adminCoinsHint:'یہ صرف مالک کو نظر آتا ہے۔ کسی بھی صارف نام میں کوائنز شامل یا کم کریں، @harizasocial اور @muhammadharis سمیت۔ ہر تبدیلی ریکارڈ میں محفوظ ہوگی اور صارف کو اطلاع ملے گی۔',adminCoinsUsername:'صارف نام',adminCoinsAction:'شامل کریں یا کم کریں',adminCoinsAdd:'➕ کوائنز شامل کریں',adminCoinsRemove:'➖ کوائنز کم کریں',adminCoinsAmount:'کوائنز',adminCoinsReason:'وجہ',adminCoinsReasonPh:'وجہ (لازمی)',adminCoinsSubmit:'کوائن تبدیلی لاگو کریں',adminCoinsRecent:'حالیہ کوائن تبدیلیاں',adminCoinsNone:'ابھی کوئی کوائن تبدیلی نہیں۔',adminCoinsBalance:'بیلنس',adminCoinsBy:'بذریعہ',adminCoinsAddedWord:'شامل کیے',adminCoinsRemovedWord:'کم کیے',adminCoinsConfirmSummary:'@{username} {dir} {coins} کوائنز {action}؟ تصدیق کے لیے دوبارہ دبائیں۔',adminCoinsToWord:'میں',adminCoinsFromWord:'سے'});
Object.assign(I18N.ar,{adminCoinsTitle:'🪙 عملات المشرف',adminCoinsHint:'يظهر هذا للمالك فقط. أضف أو أزل العملات لأي اسم مستخدم، بما في ذلك @harizasocial و @muhammadharis. يُحفظ كل تغيير في السجل ويصل المستخدم إشعار.',adminCoinsUsername:'اسم المستخدم',adminCoinsAction:'إضافة أو إزالة',adminCoinsAdd:'➕ إضافة عملات',adminCoinsRemove:'➖ إزالة عملات',adminCoinsAmount:'العملات',adminCoinsReason:'السبب',adminCoinsReasonPh:'السبب (مطلوب)',adminCoinsSubmit:'تطبيق تغيير العملات',adminCoinsRecent:'تغييرات العملات الأخيرة',adminCoinsNone:'لا يوجد تغيير عملات بعد.',adminCoinsBalance:'الرصيد',adminCoinsBy:'بواسطة',adminCoinsAddedWord:'أُضيفت',adminCoinsRemovedWord:'أُزيلت',adminCoinsConfirmSummary:'{action} {coins} عملة {dir} @{username}؟ اضغط مرة أخرى للتأكيد.',adminCoinsToWord:'إلى',adminCoinsFromWord:'من'});

function currentLang() { return localStorage.getItem('hariza-lang') || 'en'; }
function t(key) { const lang = currentLang(); return (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key; }
// Moderation messages follow the selected app language (en/ur/ar).
// Server sends English canonical text; frontend renders localized.
function localizeModerationError(message) {
  const msg = String(message || '');
  const removed = msg.match(/Your (comment|post|status) was removed because it breaks HARIZA Community Rules\./);
  if (removed) {
    let out = t(removed[1] === 'comment' ? 'modRemovedComment' : removed[1] === 'status' ? 'modRemovedStatus' : 'modRemovedPost');
    const warn = msg.match(/Warning (\d+) of 3/);
    if (warn) out += ' ' + t('modWarningOf').replace('{n}', warn[1]);
    return out;
  }
  const restricted = msg.match(/Your account is restricted because of Community Rules warnings\. You cannot post or comment until (.+?)\.?$/);
  if (restricted) return t('modRestricted').replace('{date}', restricted[1]);
  const warnNotif = msg.match(/^Warning (\d+) of 3: Your (comment|post|status|reel) was removed/);
  if (warnNotif) return t('modWarningOf').replace('{n}', warnNotif[1]) + ' ' + t(warnNotif[2] === 'comment' ? 'modRemovedComment' : warnNotif[2] === 'status' ? 'modRemovedStatus' : 'modRemovedPost');
  return msg;
}

// v119: server canonical English messages (wallet/upload/etc.) render
// in the selected language; numbers/names/methods stay as they are.
function localizeServerMessage(message) {
  const lang = currentLang();
  let msg = localizeModerationError(message);
  if (lang === 'en') return msg;
  const phrases = lang === 'ur' ? [
    ['Withdrawal request received:','ودڈرال درخواست مل گئی ہے:'],['Deposit request received:','ڈپازٹ درخواست مل گئی ہے:'],
    ['Coins are held; payment will be sent after manual approval. Withdrawal is allowed only once a week.','کوائنز روک لیے گئے ہیں؛ دستی منظوری کے بعد ادائیگی بھیجی جائے گی۔ ودڈرال ہفتے میں صرف ایک بار ہو سکتا ہے۔'],
    ['Coins will be added after payment is verified and the admin approves.','ادائیگی کی تصدیق اور ایڈمن منظوری کے بعد کوائنز شامل ہوں گے۔'],
    ['Your deposit has been approved:','آپ کی ڈپازٹ منظور ہو گئی ہے:'],['have been added to your wallet.','آپ کے والٹ میں شامل ہو گئے ہیں۔'],
    ['Your deposit request was rejected:','آپ کی ڈپازٹ درخواست مسترد ہو گئی ہے:'],['Payment could not be verified.','ادائیگی کی تصدیق نہیں ہو سکی۔'],
    ['Your withdrawal has been approved:','آپ کی ودڈرال منظور ہو گئی ہے:'],['has been sent.','بھیج دی گئی ہے۔'],
    ['Your withdrawal request was rejected;','آپ کی ودڈرال درخواست مسترد ہو گئی ہے؛'],['have been returned to your wallet.','آپ کے والٹ میں واپس آ گئے ہیں۔'],
    ['Minimum coin purchase is 500 coins (Rs 50).','کوائنز خریداری کم از کم 500 کوائنز (50 روپے) ہے۔'],
    ['Withdrawal is available at 5000 coins (Rs 500). Less than that cannot be withdrawn.','ودڈرال 5000 کوائنز (500 روپے) ہونے پر ہوگا۔ اس سے کم ودڈرال نہیں ہو سکتا۔'],
    ['Withdrawal is allowed only once a week. Please send the next request after 7 days.','ودڈرال ہفتے میں صرف ایک بار ہو سکتا ہے۔ اگلی درخواست 7 دن بعد بھیجیں۔'],
    ['You do not have enough coins. Current coins:','آپ کے پاس اتنے کوائنز نہیں ہیں۔ موجودہ کوائنز:'],['Withdrawal requires 5000 coins.','ودڈرال کے لیے 5000 کوائنز لازمی ہیں۔'],
    ['This Transaction ID has already been used. Please enter the correct Transaction ID.','یہ ٹرانزیکشن آئی ڈی پہلے استعمال ہو چکی ہے۔ صحیح ٹرانزیکشن آئی ڈی لکھیں۔'],
    ['Please enter the payment Transaction ID; payment will be verified from it.','ادائیگی کی ٹرانزیکشن آئی ڈی لکھیں؛ اسی سے ادائیگی کی تصدیق ہوگی۔'],
    ['Please enter your sending number/account.','اپنا بھیجنے والا نمبر/اکاؤنٹ لکھیں۔'],
    ['Please enter your number/account to receive the withdrawal.','اپنا نمبر/اکاؤنٹ لکھیں جس پر ودڈرال ملے گا۔'],
    ['Please enter the name on the account.','اکاؤنٹ پر جو نام ہے وہ لکھیں۔'],
    ['Please choose a valid payment method.','صحیح ادائیگی کا طریقہ منتخب کریں۔'],
    ['deposit is not available yet. Please choose another method.','پر ڈپازٹ ابھی نہیں ہے۔ دوسرا طریقہ منتخب کریں۔'],
    ['withdrawal is not available yet. Please choose another method.','پر ودڈرال ابھی نہیں ہے۔ دوسرا طریقہ منتخب کریں۔'],
    ['Please enter a valid number of coins.','کوائنز صحیح لکھیں۔'],
    ['Please enter coins in multiples of 100: 100 coins = Rs 10.','کوائنز 100 کے حساب سے لکھیں: 100 کوائنز = 10 روپے۔'],
    ['Please send only on the','صرف'],['network. Sending on the wrong network can lose your money.','نیٹ ورک پر بھیجیں۔ غلط نیٹ ورک پر بھیجنے سے پیسے ضائع ہو سکتے ہیں۔'],
    ['The request could not be created. Please try again.','درخواست نہیں بن سکی، دوبارہ کوشش کریں۔'],
    ['Request not found.','درخواست نہیں ملی۔'],['Approved.','منظور ہو گیا ہے۔'],['Rejected.','مسترد ہو گیا ہے۔'],
    ['Upload did not complete. Please try again.','اپ لوڈ مکمل نہیں ہوا۔ دوبارہ کوشش کریں۔'],
    ['Please log in first.','پہلے لاگ ان کریں۔'],['User not found.','صارف نہیں ملا۔'],
    ['sent a withdrawal request:','نے ودڈرال درخواست بھیجی ہے:'],['sent a deposit request:','نے ڈپازٹ درخواست بھیجی ہے:'],
    ['Please approve/reject it in Admin.','ایڈمن میں منظور/مسترد کریں۔'],
    ['Not enough coins for this gift. Please deposit coins first.','اس گفٹ کے لیے کوائنز کافی نہیں ہیں۔ پہلے کوائنز ڈپازٹ کریں۔'],
    ['Only the owner can add or remove coins.','صرف مالک کوائنز شامل یا کم کر سکتا ہے۔'],
    ['Please enter the username.','صارف نام لکھیں۔'],['Please choose Add or Remove.','شامل کرنا یا کم کرنا منتخب کریں۔'],
    ['Please enter a valid number of coins (1 to 10000000).','کوائنز صحیح لکھیں (1 سے 10000000)۔'],
    ['Please write the reason.','وجہ لکھیں۔'],['Please confirm this coin change.','اس کوائن تبدیلی کی تصدیق کریں۔'],
    ['User not found. Please check the username.','صارف نہیں ملا۔ صارف نام چیک کریں۔'],
    ['This account has only','اس اکاؤنٹ میں صرف'],['More than the balance cannot be removed.','بیلنس سے زیادہ کم نہیں ہو سکتے۔'],
    ['The coin change could not be done. Please try again.','کوائن تبدیلی نہیں ہو سکی۔ دوبارہ کوشش کریں۔'],
    ['HARIZA SOCIAL added','حریزہ سوشل نے آپ کے والٹ میں'],['coins to your wallet. New balance:','کوائنز شامل کیے۔ نیا بیلنس:'],
    ['HARIZA SOCIAL removed','حریزہ سوشل نے آپ کے والٹ سے'],['coins from your wallet. New balance:','کوائنز کم کیے۔ نیا بیلنس:'],
    ['coins added to','کوائنز شامل ہو گئے'],['coins removed from','کوائنز کم ہو گئے'],['New balance:','نیا بیلنس:'],['Reason:','وجہ:'],
    ['coins','کوائنز'],
  ] : [
    ['Withdrawal request received:','تم استلام طلب السحب:'],['Deposit request received:','تم استلام طلب الإيداع:'],
    ['Coins are held; payment will be sent after manual approval. Withdrawal is allowed only once a week.','العملات محجوزة؛ سيتم إرسال الدفع بعد الموافقة اليدوية. السحب مسموح مرة واحدة في الأسبوع فقط.'],
    ['Coins will be added after payment is verified and the admin approves.','ستضاف العملات بعد التحقق من الدفع وموافقة المشرف.'],
    ['Your deposit has been approved:','تمت الموافقة على إيداعك:'],['have been added to your wallet.','أضيفت إلى محفظتك.'],
    ['Your deposit request was rejected:','تم رفض طلب إيداعك:'],['Payment could not be verified.','تعذّر التحقق من الدفع.'],
    ['Your withdrawal has been approved:','تمت الموافقة على سحبك:'],['has been sent.','تم إرساله.'],
    ['Your withdrawal request was rejected;','تم رفض طلب سحبك؛'],['have been returned to your wallet.','أعيدت إلى محفظتك.'],
    ['Minimum coin purchase is 500 coins (Rs 50).','الحد الأدنى لشراء العملات 500 عملة (50 روبية).'],
    ['Withdrawal is available at 5000 coins (Rs 500). Less than that cannot be withdrawn.','السحب متاح عند 5000 عملة (500 روبية). لا يمكن سحب أقل من ذلك.'],
    ['Withdrawal is allowed only once a week. Please send the next request after 7 days.','السحب مسموح مرة واحدة في الأسبوع فقط. أرسل الطلب التالي بعد 7 أيام.'],
    ['You do not have enough coins. Current coins:','ليس لديك عملات كافية. العملات الحالية:'],['Withdrawal requires 5000 coins.','السحب يتطلب 5000 عملة.'],
    ['This Transaction ID has already been used. Please enter the correct Transaction ID.','معرف المعاملة هذا مستخدم من قبل. أدخل معرف المعاملة الصحيح.'],
    ['Please enter the payment Transaction ID; payment will be verified from it.','أدخل معرف معاملة الدفع؛ سيتم التحقق من الدفع منه.'],
    ['Please enter your sending number/account.','أدخل رقمك/حسابك المرسل.'],
    ['Please enter your number/account to receive the withdrawal.','أدخل رقمك/حسابك لاستلام السحب.'],
    ['Please enter the name on the account.','أدخل الاسم الموجود على الحساب.'],
    ['Please choose a valid payment method.','اختر طريقة دفع صحيحة.'],
    ['deposit is not available yet. Please choose another method.','الإيداع غير متاح بعد. اختر طريقة أخرى.'],
    ['withdrawal is not available yet. Please choose another method.','السحب غير متاح بعد. اختر طريقة أخرى.'],
    ['Please enter a valid number of coins.','أدخل عددًا صحيحًا من العملات.'],
    ['Please enter coins in multiples of 100: 100 coins = Rs 10.','أدخل العملات بمضاعفات 100: 100 عملة = 10 روبية.'],
    ['Please send only on the','أرسل فقط على شبكة'],['network. Sending on the wrong network can lose your money.','. الإرسال على شبكة خاطئة قد يضيّع أموالك.'],
    ['The request could not be created. Please try again.','تعذّر إنشاء الطلب. حاول مرة أخرى.'],
    ['Request not found.','الطلب غير موجود.'],['Approved.','تمت الموافقة.'],['Rejected.','تم الرفض.'],
    ['Upload did not complete. Please try again.','لم يكتمل الرفع. حاول مرة أخرى.'],
    ['Please log in first.','سجّل الدخول أولًا.'],['User not found.','المستخدم غير موجود.'],
    ['sent a withdrawal request:','أرسل طلب سحب:'],['sent a deposit request:','أرسل طلب إيداع:'],
    ['Please approve/reject it in Admin.','يرجى الموافقة/الرفض في المشرف.'],
    ['Not enough coins for this gift. Please deposit coins first.','العملات غير كافية لهذه الهدية. أودع العملات أولاً.'],
    ['Only the owner can add or remove coins.','المالك فقط يمكنه إضافة العملات أو إزالتها.'],
    ['Please enter the username.','أدخل اسم المستخدم.'],['Please choose Add or Remove.','اختر الإضافة أو الإزالة.'],
    ['Please enter a valid number of coins (1 to 10000000).','أدخل عددًا صحيحًا من العملات (1 إلى 10000000).'],
    ['Please write the reason.','اكتب السبب.'],['Please confirm this coin change.','أكّد تغيير العملات هذا.'],
    ['User not found. Please check the username.','المستخدم غير موجود. تحقق من اسم المستخدم.'],
    ['This account has only','هذا الحساب لديه فقط'],['More than the balance cannot be removed.','لا يمكن إزالة أكثر من الرصيد.'],
    ['The coin change could not be done. Please try again.','تعذّر تغيير العملات. حاول مرة أخرى.'],
    ['HARIZA SOCIAL added','أضاف حريزة سوشل إلى محفظتك'],['coins to your wallet. New balance:','عملة. الرصيد الجديد:'],
    ['HARIZA SOCIAL removed','أزال حريزة سوشل من محفظتك'],['coins from your wallet. New balance:','عملة. الرصيد الجديد:'],
    ['coins added to','عملة أُضيفت إلى'],['coins removed from','عملة أُزيلت من'],['New balance:','الرصيد الجديد:'],['Reason:','السبب:'],
    ['coins','عملات'],
  ];
  for (const [en, tr] of phrases) msg = msg.split(en).join(tr);
  return msg;
}
function renderModerationStatus() {
  const el = $('moderationStatus');
  if (!el || !me) return;
  const mod = me.moderation || { warnings: 0, restrictedUntil: null };
  el.textContent = mod.warnings
    ? '⚠️ ' + t('warningStatus') + ': ' + mod.warnings + ' / 3' + (mod.restrictedUntil ? ' · ' + t('restrictedUntil') + ': ' + new Date(mod.restrictedUntil).toLocaleString() : '')
    : '✅ ' + t('noWarnings');
}

// v119: static UI text (index.html) exact-match translation; user content containers skipped.
const STATIC_I18N = {"Add Status": ["اسٹیٹس شامل کریں", "إضافة حالة"], "Album": ["البم", "الألبوم"], "Allow calls": ["کالز کی اجازت دیں", "السماح بالمكالمات"], "Apply for the blue tick (verification + owner approval)": ["بلیو ٹک کے لیے درخواست دیں (تصدیق + مالک کی منظوری)", "قدّم طلب العلامة الزرقاء (التحقق + موافقة المالك)"], "Back to log in": ["لاگ ان پر واپس", "العودة لتسجيل الدخول"], "Background colour for this chat": ["اس گفتگو کا پس منظر رنگ", "لون خلفية هذه الدردشة"], "Black & Gold": ["کالا اور سنہرا", "أسود وذهبي"], "Black & White": ["کالا اور سفید", "أسود وأبيض"], "Bright": ["روشن", "مشرق"], "Bronze badge on your profile": ["آپ کی پروفائل پر کانسی کا بیج", "شارة برونزية على ملفك"], "Cancel": ["منسوخ کریں", "إلغاء"], "Change Password": ["پاس ورڈ بدلیں", "تغيير كلمة المرور"], "Chat": ["گفتگو", "دردشة"], "Chat Settings": ["گفتگو کی ترتیبات", "إعدادات الدردشة"], "Choose the sound for new messages in this chat.": ["اس گفتگو کے نئے پیغامات کی آواز منتخب کریں۔", "اختر صوت الرسائل الجديدة في هذه الدردشة."], "Choose which tone plays when this person calls you. Tap Preview to listen first.": ["منتخب کریں کہ یہ شخص کال کرے تو کون سی آواز بجے۔ پہلے سننے کے لیے پیش نظارہ دبائیں۔", "اختر النغمة عند اتصال هذا الشخص بك. اضغط المعاينة للاستماع أولًا."], "Choose your favourite theme. It will stay saved on this device.": ["اپنا پسندیدہ تھیم منتخب کریں۔ یہ اس ڈیوائس پر محفوظ رہے گا۔", "اختر مظهرك المفضل. سيبقى محفوظًا على هذا الجهاز."], "Close": ["بند کریں", "إغلاق"], "Coffee Brown": ["کافی بھورا", "بني قهوة"], "Comments": ["تبصرے", "التعليقات"], "Cool": ["ٹھنڈا", "بارد"], "Create Group": ["گروپ بنائیں", "إنشاء مجموعة"], "Default post audience": ["پوسٹ کے پہلے سے طے ناظرین", "جمهور المنشور الافتراضي"], "Default status audience": ["اسٹیٹس کے پہلے سے طے ناظرین", "جمهور الحالة الافتراضي"], "Description": ["تفصیل", "الوصف"], "Diamond badge + diamond DP frame": ["ہیرے کا بیج + ہیرے کا DP فریم", "شارة ماسية + إطار صورة ماسي"], "Edit Profile": ["پروفائل میں ترمیم کریں", "تعديل الملف"], "Emerald": ["زمرد", "زمردي"], "Emerald Green": ["زمردی سبز", "أخضر زمردي"], "Filter": ["فلٹر", "فلتر"], "Follow": ["فالو کریں", "متابعة"], "Font": ["فونٹ", "الخط"], "Forgot password?": ["پاس ورڈ بھول گئے؟", "نسيت كلمة المرور؟"], "General": ["عام", "عام"], "Gold badge + gold DP frame": ["سنہرا بیج + سنہرا DP فریم", "شارة ذهبية + إطار صورة ذهبي"], "Group": ["گروپ", "مجموعة"], "Group name": ["گروپ کا نام", "اسم المجموعة"], "Har tarah ke songs": ["ہر طرح کے گانے", "أغانٍ من كل الأنواع"], "Incoming call": ["آنے والی کال", "مكالمة واردة"], "Instrumental": ["سازینہ", "موسيقى آلية"], "Invites": ["دعوتیں", "الدعوات"], "Join Group": ["گروپ میں شامل ہوں", "انضم إلى المجموعة"], "Kashmir Snow": ["کشمیر برف", "ثلج كشمير"], "Keep current song": ["موجودہ گانا رکھیں", "إبقاء الأغنية الحالية"], "Language": ["زبان", "اللغة"], "Light": ["ہلکا", "فاتح"], "Likes": ["پسند", "الإعجابات"], "Loading posts...": ["پوسٹس لوڈ ہو رہی ہیں...", "جارٍ تحميل المنشورات..."], "Loading users...": ["صارفین لوڈ ہو رہے ہیں...", "جارٍ تحميل المستخدمين..."], "Log out": ["لاگ آؤٹ", "تسجيل الخروج"], "Maroon": ["میرون", "عنابي"], "Maroon Royal": ["شاہی میرون", "عنابي ملكي"], "Message notifications": ["پیغام اطلاعات", "إشعارات الرسائل"], "Mint Green": ["پودینہ سبز", "أخضر نعناعي"], "Navy & Gold": ["نیوی اور سنہرا", "كحلي وذهبي"], "Navy Gold": ["نیوی سنہرا", "كحلي ذهبي"], "New followers": ["نئے فالوورز", "متابِعون جدد"], "Next →": ["اگلا ←", "التالي ←"], "No group": ["کوئی گروپ نہیں", "لا مجموعة"], "No song": ["کوئی گانا نہیں", "بدون أغنية"], "Normal": ["عام", "عادي"], "Normal Post will appear in the Home Feed.": ["عام پوسٹ ہوم فیڈ میں نظر آئے گی۔", "سيظهر المنشور العادي في الصفحة الرئيسية."], "People": ["لوگ", "الأشخاص"], "Platinum badge + platinum DP frame": ["پلاٹینم بیج + پلاٹینم DP فریم", "شارة بلاتينية + إطار صورة بلاتيني"], "Post in group (optional)": ["گروپ میں پوسٹ کریں (اختیاری)", "النشر في مجموعة (اختياري)"], "Posts": ["پوسٹس", "المنشورات"], "Prize": ["انعام", "الجائزة"], "Profile picture": ["پروفائل تصویر", "الصورة الشخصية"], "Public group — everyone can see and join.": ["عوامی گروپ — سب دیکھ اور شامل ہو سکتے ہیں۔", "مجموعة عامة — يمكن للجميع الرؤية والانضمام."], "Purple": ["جامنی", "بنفسجي"], "Purple Night": ["جامنی رات", "ليل بنفسجي"], "Reset password": ["پاس ورڈ ری سیٹ کریں", "إعادة تعيين كلمة المرور"], "Retry": ["دوبارہ کوشش کریں", "إعادة المحاولة"], "Rose Pink": ["گلابی", "وردي"], "Royal Blue": ["شاہی نیلا", "أزرق ملكي"], "Ruby badge + ruby DP frame": ["یاقوت بیج + یاقوت DP فریم", "شارة ياقوتية + إطار صورة ياقوتي"], "Save Settings": ["ترتیبات محفوظ کریں", "حفظ الإعدادات"], "Save changes": ["تبدیلیاں محفوظ کریں", "حفظ التغييرات"], "Send reset code by email": ["ای میل سے ری سیٹ کوڈ بھیجیں", "إرسال رمز إعادة التعيين بالبريد"], "Settings are saved automatically for this chat.": ["اس گفتگو کی ترتیبات خودکار محفوظ ہو جاتی ہیں۔", "تُحفظ الإعدادات تلقائيًا لهذه الدردشة."], "Show notifications for messages from this chat": ["اس گفتگو کے پیغامات کی اطلاعات دکھائیں", "إظهار إشعارات رسائل هذه الدردشة"], "Silver badge on your profile": ["آپ کی پروفائل پر چاندی کا بیج", "شارة فضية على ملفك"], "Soft Pink": ["ہلکا گلابی", "وردي فاتح"], "Song category: General": ["گانے کا زمرہ: عام", "فئة الأغنية: عام"], "Status 24 ghante baad khud delete ho jayega.": ["اسٹیٹس 24 گھنٹے بعد خود حذف ہو جائے گا۔", "ستُحذف الحالة تلقائيًا بعد 24 ساعة."], "Status kis ko nazar aaye?": ["اسٹیٹس کس کو نظر آئے؟", "لمن تظهر الحالة؟"], "Status likes": ["اسٹیٹس پسند", "إعجابات الحالة"], "Sunset": ["غروب", "غروب الشمس"], "Sunset Orange": ["غروب نارنجی", "برتقالي الغروب"], "Teal": ["ٹیل", "أخضر مزرق"], "Teal Blue": ["ٹیل نیلا", "أزرق مخضر"], "Text size": ["متن کا سائز", "حجم النص"], "Theme": ["تھیم", "المظهر"], "Uploading...": ["اپ لوڈ ہو رہا ہے...", "جارٍ الرفع..."], "Verification:": ["تصدیق:", "التحقق:"], "Vibrate when this person calls you": ["یہ شخص کال کرے تو وائبریٹ کریں", "الاهتزاز عند اتصال هذا الشخص"], "Vibration on incoming call": ["آنے والی کال پر وائبریشن", "الاهتزاز عند مكالمة واردة"], "Vintage": ["قدیم انداز", "كلاسيكي"], "Vivid": ["چمکدار", "زاهي"], "Warm": ["گرم", "دافئ"], "What's on your mind?": ["آپ کے ذہن میں کیا ہے؟", "بم تفكر؟"], "Who can see this post?": ["یہ پوسٹ کون دیکھ سکتا ہے؟", "من يمكنه رؤية هذا المنشور؟"], "You Get": ["آپ کو ملے گا", "تحصل على"], "Your text": ["آپ کا متن", "نصك"], "← Back": ["← واپس", "← رجوع"], "← Previous": ["← پچھلا", "← السابق"], "↖ Corner": ["↖ کونا", "↖ زاوية"], "↗ Corner": ["↗ کونا", "↗ زاوية"], "↘ Corner": ["↘ کونا", "↘ زاوية"], "↙ Corner": ["↙ کونا", "↙ زاوية"], "▶ Play All Songs": ["▶ تمام گانے چلائیں", "▶ تشغيل كل الأغاني"], "● Center": ["● درمیان", "● الوسط"], "☑️ Blue Tick Eligible": ["☑️ بلیو ٹک کے اہل", "☑️ مؤهل للعلامة الزرقاء"], "☑️ Blue Tick Policy": ["☑️ بلیو ٹک پالیسی", "☑️ سياسة العلامة الزرقاء"], "♦️ Ruby Inviter": ["♦️ یاقوت دعوت دینے والا", "♦️ الداعي الياقوتي"], "⚙️ Settings": ["⚙️ ترتیبات", "⚙️ الإعدادات"], "✅ Accept": ["✅ قبول کریں", "✅ قبول"], "✍️ Post in Group": ["✍️ گروپ میں پوسٹ کریں", "✍️ النشر في مجموعة"], "✏️ Edit": ["✏️ ترمیم", "✏️ تعديل"], "✏️ Edit Post": ["✏️ پوسٹ میں ترمیم", "✏️ تعديل المنشور"], "✕ Close": ["✕ بند کریں", "✕ إغلاق"], "❌ Decline": ["❌ رد کریں", "❌ رفض"], "❌ End Call": ["❌ کال ختم کریں", "❌ إنهاء المكالمة"], "➕ Create Group": ["➕ گروپ بنائیں", "➕ إنشاء مجموعة"], "⬇ Download App": ["⬇ ایپ ڈاؤن لوڈ کریں", "⬇ تنزيل التطبيق"], "⭕ Add Status": ["⭕ اسٹیٹس شامل کریں", "⭕ إضافة حالة"], "🌍 Public": ["🌍 عوامی", "🌍 عام"], "🌍 Public — everyone": ["🌍 عوامی — سب کے لیے", "🌍 عام — للجميع"], "🌐 Language & Appearance": ["🌐 زبان اور ظاہری شکل", "🌐 اللغة والمظهر"], "🎁 Prize List — Invite Badges": ["🎁 انعامات کی فہرست — دعوتی بیجز", "🎁 قائمة الجوائز — شارات الدعوة"], "🎤 Mic On": ["🎤 مائیک آن", "🎤 الميكروفون يعمل"], "🎤 Mute": ["🎤 خاموش کریں", "🎤 كتم"], "🎥 Video": ["🎥 ویڈیو", "🎥 فيديو"], "🎧 App Song": ["🎧 ایپ گانا", "🎧 أغنية التطبيق"], "🎧 Hariza App Songs": ["🎧 حریزہ ایپ گانے", "🎧 أغاني تطبيق حريزة"], "🎧 Status Song": ["🎧 اسٹیٹس گانا", "🎧 أغنية الحالة"], "🎨 Appearance": ["🎨 ظاہری شکل", "🎨 المظهر"], "🎨 Chat Theme": ["🎨 گفتگو تھیم", "🎨 مظهر الدردشة"], "🎬 Create Reel — Camera": ["🎬 ریل بنائیں — کیمرہ", "🎬 إنشاء ريل — الكاميرا"], "🎬 Reel": ["🎬 ریل", "🎬 ريل"], "🎬 Video": ["🎬 ویڈیو", "🎬 فيديو"], "🎵 Call Ringtone": ["🎵 کال رنگ ٹون", "🎵 نغمة الاتصال"], "🎵 Song": ["🎵 گانا", "🎵 أغنية"], "🎵 Song Albums": ["🎵 گانوں کے البم", "🎵 ألبومات الأغاني"], "🏆 Invite Rewards & Blue Tick": ["🏆 دعوتی انعامات اور بلیو ٹک", "🏆 مكافآت الدعوة والعلامة الزرقاء"], "🏆 Platinum Inviter": ["🏆 پلاٹینم دعوت دینے والا", "🏆 الداعي البلاتيني"], "👁️ Preview": ["👁️ پیش نظارہ", "👁️ معاينة"], "👤 Account": ["👤 اکاؤنٹ", "👤 الحساب"], "👤 Profile": ["👤 پروفائل", "👤 الملف الشخصي"], "👥 Create Public Group": ["👥 عوامی گروپ بنائیں", "👥 إنشاء مجموعة عامة"], "👥 Followers": ["👥 فالوورز", "👥 المتابِعون"], "👥 Followers — sirf followers ko": ["👥 فالوورز — صرف فالوورز کو", "👥 المتابِعون — للمتابِعين فقط"], "👥 Public Groups": ["👥 عوامی گروپس", "👥 مجموعات عامة"], "💎 Diamond Inviter": ["💎 ہیرا دعوت دینے والا", "💎 الداعي الماسي"], "💬 Message Tone": ["💬 پیغام آواز", "💬 نغمة الرسائل"], "💬 Messages": ["💬 پیغامات", "💬 الرسائل"], "💾 Save Draft": ["💾 ڈرافٹ محفوظ کریں", "💾 حفظ المسودة"], "📁 Files": ["📁 فائلیں", "📁 الملفات"], "📂 Load Draft": ["📂 ڈرافٹ لوڈ کریں", "📂 تحميل المسودة"], "📝 My Posts & Videos": ["📝 میری پوسٹس اور ویڈیوز", "📝 منشوراتي وفيديوهاتي"], "📝 Normal Post": ["📝 عام پوسٹ", "📝 منشور عادي"], "📞 Audio": ["📞 آڈیو", "📞 صوت"], "📞 Calls": ["📞 کالز", "📞 المكالمات"], "📱 App": ["📱 ایپ", "📱 التطبيق"], "📷 Camera": ["📷 کیمرہ", "📷 الكاميرا"], "📷 Camera Off": ["📷 کیمرہ بند", "📷 إيقاف الكاميرا"], "📷 Camera On": ["📷 کیمرہ آن", "📷 تشغيل الكاميرا"], "📷 Cover photo": ["📷 کور تصویر", "📷 صورة الغلاف"], "📷 Hariza Camera": ["📷 حریزہ کیمرہ", "📷 كاميرا حريزة"], "📸 Photo": ["📸 تصویر", "📸 صورة"], "🔄 Flip Camera": ["🔄 کیمرہ پلٹیں", "🔄 قلب الكاميرا"], "🔒 Only Me": ["🔒 صرف میں", "🔒 أنا فقط"], "🔒 Only Me — sirf mujhe": ["🔒 صرف میں — صرف مجھے", "🔒 أنا فقط — لي فقط"], "🔒 Privacy": ["🔒 رازداری", "🔒 الخصوصية"], "🔒 Private account": ["🔒 نجی اکاؤنٹ", "🔒 حساب خاص"], "🔔 Notifications": ["🔔 اطلاعات", "🔔 الإشعارات"], "🔖 Saved Posts": ["🔖 محفوظ پوسٹس", "🔖 المنشورات المحفوظة"], "🔗 Share": ["🔗 شیئر کریں", "🔗 مشاركة"], "🔥 Trending Songs": ["🔥 مقبول گانے", "🔥 الأغاني الرائجة"], "🔴 Record Video": ["🔴 ویڈیو ریکارڈ کریں", "🔴 تسجيل فيديو"], "🖼️ Create Reel — Gallery": ["🖼️ ریل بنائیں — گیلری", "🖼️ إنشاء ريل — المعرض"], "🖼️ Photo": ["🖼️ تصویر", "🖼️ صورة"], "🖼️ Picture": ["🖼️ تصویر", "🖼️ صورة"], "🖼️ Upload from Gallery": ["🖼️ گیلری سے اپ لوڈ کریں", "🖼️ الرفع من المعرض"], "🗑️ Delete": ["🗑️ حذف کریں", "🗑️ حذف"], "🗑️ Delete Group": ["🗑️ گروپ حذف کریں", "🗑️ حذف المجموعة"], "🛡️ Security": ["🛡️ حفاظت", "🛡️ الأمان"], "🤍 Like": ["🤍 پسند کریں", "🤍 إعجاب"], "🥇 Gold Inviter": ["🥇 سنہرا دعوت دینے والا", "🥇 الداعي الذهبي"], "🥈 Silver Inviter": ["🥈 چاندی دعوت دینے والا", "🥈 الداعي الفضي"], "🥉 Bronze Inviter": ["🥉 کانسی دعوت دینے والا", "🥉 الداعي البرونزي"], "Add an App Song to picture/video · Full drama video up to 2 GB · Song up to 100 MB": ["تصویر/ویڈیو پر ایپ گانا لگائیں · مکمل ڈرامہ ویڈیو 2 GB تک · گانا 100 MB تک", "أضف أغنية التطبيق إلى صورة/فيديو · فيديو دراما كامل حتى 2 GB · أغنية حتى 100 MB"], "Text position — ya text ko drag karke jahan chahein le jayein": ["متن کی جگہ — یا متن کو گھسیٹ کر جہاں چاہیں لے جائیں", "موضع النص — أو اسحب النص إلى حيث تريد"], "Invite friends with your personal link and earn badges. Your invite count is real — only people who join with your link are counted.": ["اپنے ذاتی لنک سے دوستوں کو دعوت دیں اور بیجز کمائیں۔ آپ کی دعوتوں کی تعداد اصل ہے — صرف وہی لوگ گنے جاتے ہیں جو آپ کے لنک سے شامل ہوں۔", "ادعُ الأصدقاء برابطك الشخصي واكسب الشارات. عدد دعواتك حقيقي — يُحسب فقط من ينضم برابطك."], "Path 1 — Invites:": ["راستہ 1 — دعوتیں:", "المسار 1 — الدعوات:"], "Path 2 — Creator:": ["راستہ 2 — تخلیق کار:", "المسار 2 — صانع المحتوى:"], "reach 1,000 invites.": ["1,000 دعوتوں تک پہنچیں۔", "الوصول إلى 1,000 دعوة."], "50,000 followers + 500,000 likes + 30 posts/reels + a 30-day-old account + a complete profile (DP + bio).": ["50,000 فالوورز + 500,000 پسند + 30 پوسٹس/ریلز + 30 دن پرانا اکاؤنٹ + مکمل پروفائل (DP + بائیو)۔", "50,000 متابِع + 500,000 إعجاب + 30 منشورًا/ريل + حساب عمره 30 يومًا + ملف كامل (الصورة + النبذة)."], "If this is off, calls from this person will not ring and you cannot call them from this chat": ["اگر یہ بند ہو تو اس شخص کی کالز نہیں بجیں گی اور آپ اس گفتگو سے انہیں کال نہیں کر سکیں گے", "إذا كان هذا متوقفًا، لن ترن مكالمات هذا الشخص ولن تتمكن من الاتصال به من هذه الدردشة"], "When your account is private, only approved followers can see your posts, reels and stories. New followers must send a request that you accept or reject.": ["جب آپ کا اکاؤنٹ نجی ہو تو صرف منظور شدہ فالوورز آپ کی پوسٹس، ریلز اور کہانیاں دیکھ سکتے ہیں۔ نئے فالوورز کو درخواست بھیجنی ہوگی جسے آپ قبول یا رد کریں گے۔", "عندما يكون حسابك خاصًا، يمكن للمتابِعين الموافق عليهم فقط رؤية منشوراتك وريلزك وقصصك. يجب على المتابِعين الجدد إرسال طلب تقبله أو ترفضه."], "CNIC front photo, CNIC back photo and a live face photo are required. Your profile name must match your CNIC. Your documents are private — only the official reviewer can see them, and they are deleted after the decision.": ["شناختی کارڈ کے سامنے کی تصویر، پیچھے کی تصویر اور چہرے کی لائیو تصویر لازمی ہے۔ پروفائل کا نام شناختی کارڈ سے ملنا چاہیے۔ آپ کے دستاویزات نجی ہیں — صرف آفیشل جائزہ لینے والا دیکھ سکتا ہے، اور فیصلے کے بعد حذف کر دیے جاتے ہیں۔", "مطلوب صورة وجه بطاقة الهوية وصورة ظهرها وصورة وجه مباشرة. يجب أن يطابق اسم ملفك بطاقة الهوية. مستنداتك خاصة — يراها المراجع الرسمي فقط، وتُحذف بعد القرار."], "Blue tick policy: the official account, the founder, members who reach 1,000 invites, creators with 50,000 followers and 500,000 likes (with 30 posts/reels, a 30-day-old account and a complete profile), and notable creators or businesses approved by the owner. Owner approval is always required. Blue ticks are never sold.": ["بلیو ٹک پالیسی: آفیشل اکاؤنٹ، بانی، 1,000 دعوتوں تک پہنچنے والے ممبران، 50,000 فالوورز اور 500,000 پسند والے تخلیق کار (30 پوسٹس/ریلز، 30 دن پرانا اکاؤنٹ اور مکمل پروفائل کے ساتھ)، اور مالک کے منظور شدہ نمایاں تخلیق کار یا کاروبار۔ مالک کی منظوری ہمیشہ لازمی ہے۔ بلیو ٹک کبھی فروخت نہیں ہوتے۔", "سياسة العلامة الزرقاء: الحساب الرسمي والمؤسس والأعضاء الذين يصلون إلى 1,000 دعوة وصنّاع المحتوى بـ50,000 متابِع و500,000 إعجاب (مع 30 منشورًا/ريل وحساب عمره 30 يومًا وملف كامل) وصنّاع المحتوى أو الأعمال البارزة بموافقة المالك. موافقة المالك مطلوبة دائمًا. العلامات الزرقاء لا تُباع أبدًا."], "The blue tick is given only after owner approval. Blue ticks are never sold. The official account, the founder, and notable creators or businesses approved by the owner can also be verified.": ["بلیو ٹک صرف مالک کی منظوری کے بعد دیا جاتا ہے۔ بلیو ٹک کبھی فروخت نہیں ہوتے۔ آفیشل اکاؤنٹ، بانی، اور مالک کے منظور شدہ نمایاں تخلیق کار یا کاروبار بھی تصدیق ہو سکتے ہیں۔", "تُمنح العلامة الزرقاء فقط بعد موافقة المالك. العلامات الزرقاء لا تُباع أبدًا. يمكن أيضًا توثيق الحساب الرسمي والمؤسس وصنّاع المحتوى أو الأعمال البارزة بموافقة المالك."]};
const staticOriginals = new WeakMap();
function applyStaticLanguage(lang) {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(node => {
    const parent = node.parentElement;
    if (!parent || parent.closest('script,style,.post,.reel,#feed,#profilePosts,#userProfilePosts,#chatMessages,.comment,.notif-card')) return;
    if (!staticOriginals.has(node)) staticOriginals.set(node, node.nodeValue);
    const orig = staticOriginals.get(node);
    const key = String(orig || '').trim();
    const tr = STATIC_I18N[key];
    if (!tr) { if (lang === 'en') node.nodeValue = orig; return; }
    node.nodeValue = lang === 'en' ? orig : orig.replace(key, tr[lang === 'ur' ? 0 : 1]);
  });
}
function applyLanguage(lang) {
  localStorage.setItem('hariza-lang', lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = (lang === 'ur' || lang === 'ar') ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (I18N[lang] && I18N[lang][key]) el.textContent = I18N[lang][key];
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (I18N[lang] && I18N[lang][key]) el.placeholder = I18N[lang][key];
  });
  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    const key = el.getAttribute('data-i18n-title');
    if (I18N[lang] && I18N[lang][key]) { el.title = I18N[lang][key]; el.setAttribute('aria-label', I18N[lang][key]); }
  });
  $('languageSelect').value = lang;
  applyStaticLanguage(lang);
  if (typeof renderModerationStatus === 'function') renderModerationStatus();
  if (typeof renderStatusOverlay === 'function' && $('statusTextOverlay')) renderStatusOverlay();
  if (typeof renderLiveTitleChips === 'function') renderLiveTitleChips();
  if (typeof updateLiveMediaButtons === 'function') updateLiveMediaButtons();
  if (typeof renderLiveIdentity === 'function' && typeof lastLiveState !== 'undefined' && lastLiveState) renderLiveIdentity(lastLiveState);
  if (token && $('page-live') && !$('page-live').classList.contains('hidden') && typeof loadLives === 'function') loadLives();
  if (typeof renderWalletTiles === 'function' && $('walletTiles')) renderWalletTiles();
  if (typeof renderWalletMethodOptions === 'function' && $('walletMethod') && walletPaymentMethods.length) renderWalletMethodOptions();
  if (typeof loadInviteRewards === 'function' && token && $('inviteRewards')) loadInviteRewards();
  if (typeof loadAdminWallet === 'function' && token) loadAdminWallet();
  if (typeof loadAdminStats === 'function' && token && me && me.isOwnerAdmin) loadAdminStats();
}

async function api(path, options = {}) {
  // v101: timeout lazmi hai - jawab atak jaye to screen hamesha
  // "Loading posts..." par nahi rukni chahiye, error + retry aaye.
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), options.timeoutMs || 25000) : null;
  let res;
  try {
    res = await fetch(path, {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller ? controller.signal : undefined,
    });
  } catch (err) {
    if (err && err.name === 'AbortError') throw new Error(t('serverNoReply'));
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(localizeServerMessage(data.error || 'Server error') + ' (code ' + res.status + ')');
  return data;
}
// Presigned PUT mein content-type signed header hai: jo value server
// ne sign ki wohi bhejni hai, file.type ki asal shakl nahi.
function normalizeMimeClient(value) {
  const mime = String(value || '').split(';')[0].trim().toLowerCase();
  const aliases = { 'image/jpg': 'image/jpeg', 'video/x-mp4': 'video/mp4', 'video/mov': 'video/quicktime', 'audio/x-mp3': 'audio/mpeg' };
  return aliases[mime] || mime;
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// v106: @username tag — valid username profile link banta hai.
function mentionHtml(text, mentions) {
  const byName = new Map((mentions || []).map(m => [String(m.username || '').toLowerCase(), m.id]));
  const src = String(text ?? '');
  const re = /(^|[^A-Za-z0-9._@])@([A-Za-z0-9._]{3,30})/g;
  let out = ''; let last = 0; let m;
  while ((m = re.exec(src))) {
    const rawName = m[2].replace(/\.+$/, '');
    const id = byName.get(rawName.toLowerCase());
    const at = m.index + m[1].length;
    out += escapeHtml(src.slice(last, at));
    if (id) {
      out += '<button type="button" class="mention-link" data-user-profile="' + escapeHtml(id) + '">@' + escapeHtml(rawName) + '</button>';
      last = at + 1 + rawName.length;
    } else {
      out += escapeHtml('@' + rawName);
      last = at + 1 + rawName.length;
    }
    re.lastIndex = last;
  }
  out += escapeHtml(src.slice(last));
  return out;
}
// Tag suggestions: caption/title/comment mein @ likhte hi logon ki list.
let mentionBox = null, mentionInput = null, mentionStart = -1, mentionItems = [], mentionActive = 0, mentionTimer = null, mentionSeq = 0;
function mentionEligible(el) {
  if (!el || !(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return false;
  if (el.type && !['text','search',''].includes(el.type)) return false;
  return ['postCaption','postTitle','editCaption','editTitle'].includes(el.id) ||
    !!el.closest('.comment-form');
}
function closeMentionBox() {
  if (mentionBox) mentionBox.classList.add('hidden');
  mentionInput = null; mentionStart = -1; mentionItems = [];
}
function ensureMentionBox() {
  if (mentionBox) return mentionBox;
  mentionBox = document.createElement('div');
  mentionBox.className = 'mention-suggest hidden';
  mentionBox.setAttribute('role', 'listbox');
  document.body.appendChild(mentionBox);
  mentionBox.addEventListener('mousedown', e => {
    const btn = e.target.closest('[data-mention-user]');
    if (!btn) return;
    e.preventDefault();
    insertMention(btn.dataset.mentionUser);
  });
  return mentionBox;
}
function insertMention(username) {
  const el = mentionInput;
  if (!el || mentionStart < 0) { closeMentionBox(); return; }
  const caret = el.selectionStart ?? el.value.length;
  const before = el.value.slice(0, mentionStart);
  const after = el.value.slice(caret);
  const insert = '@' + username + ' ';
  el.value = before + insert + after;
  const pos = before.length + insert.length;
  closeMentionBox();
  el.focus();
  try { el.setSelectionRange(pos, pos); } catch {}
  el.dispatchEvent(new Event('input', { bubbles: true }));
}
function renderMentionBox() {
  const box = ensureMentionBox();
  if (!mentionInput) { closeMentionBox(); return; }
  const r = mentionInput.getBoundingClientRect();
  box.style.left = Math.max(8, Math.min(r.left, innerWidth - 328)) + 'px';
  box.style.width = Math.min(320, Math.max(220, r.width)) + 'px';
  const below = r.bottom + 6;
  box.style.top = (below + 280 > innerHeight ? Math.max(8, r.top - 286) : below) + 'px';
  box.innerHTML = '<div class="mention-suggest-head">' + escapeHtml(t('mentionPeople')) + '</div>' +
    (mentionItems.length ? mentionItems.map((u, i) =>
      '<button type="button" role="option" aria-selected="' + (i === mentionActive) + '" class="mention-suggest-item' + (i === mentionActive ? ' active' : '') + '" data-mention-user="' + escapeHtml(u.username) + '">' +
      (u.profilePicUrl ? '<img src="' + escapeHtml(u.profilePicUrl) + '" alt="">'
        : '<span class="mention-suggest-initial">' + escapeHtml(((u.name || 'H')[0] || 'H').toUpperCase()) + '</span>') +
      '<span class="mention-suggest-names"><strong>' + escapeHtml(u.name) + '</strong>' + verifiedBadge(u) +
      '<small>@' + escapeHtml(u.username) + '</small></span></button>').join('')
      : '<div class="mention-suggest-empty">' + escapeHtml(t('mentionNoResults')) + '</div>');
  box.classList.remove('hidden');
}
async function updateMentionSuggest(el) {
  if (!mentionEligible(el) || !token) { closeMentionBox(); return; }
  const caret = el.selectionStart ?? el.value.length;
  const upto = el.value.slice(0, caret);
  const m = upto.match(/(^|[^A-Za-z0-9._@])@([A-Za-z0-9._]{0,30})$/);
  if (!m) { closeMentionBox(); return; }
  mentionInput = el;
  mentionStart = caret - m[2].length - 1;
  const q = m[2].toLowerCase();
  const seq = ++mentionSeq;
  clearTimeout(mentionTimer);
  mentionTimer = setTimeout(async () => {
    try {
      const data = await api('/api/mentions/suggest?q=' + encodeURIComponent(q));
      if (seq !== mentionSeq || mentionInput !== el) return;
      mentionItems = data.users || [];
      mentionActive = 0;
      renderMentionBox();
    } catch { if (seq === mentionSeq) closeMentionBox(); }
  }, 160);
}
document.addEventListener('input', e => { if (mentionEligible(e.target)) updateMentionSuggest(e.target); });
document.addEventListener('focusin', e => { if (mentionEligible(e.target)) updateMentionSuggest(e.target); });
document.addEventListener('keydown', e => {
  if (!mentionBox || mentionBox.classList.contains('hidden') || e.target !== mentionInput) return;
  if (e.key === 'Escape') { closeMentionBox(); }
  else if (e.key === 'ArrowDown' && mentionItems.length) { e.preventDefault(); mentionActive = (mentionActive + 1) % mentionItems.length; renderMentionBox(); }
  else if (e.key === 'ArrowUp' && mentionItems.length) { e.preventDefault(); mentionActive = (mentionActive - 1 + mentionItems.length) % mentionItems.length; renderMentionBox(); }
  else if ((e.key === 'Enter' || e.key === 'Tab') && mentionItems[mentionActive]) { e.preventDefault(); insertMention(mentionItems[mentionActive].username); }
}, true);
document.addEventListener('click', e => {
  if (mentionBox && !mentionBox.contains(e.target) && e.target !== mentionInput) closeMentionBox();
});
window.addEventListener('resize', () => { if (mentionInput) renderMentionBox(); });
function verifiedBadge(u) {
  if (!u || !u.verified) return '';
  return ' <span class="verified" title="Verified account" aria-label="Verified account"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#1877f2" d="M12 1.8 14.5 3l2.7-.6 1.1 2.6 2.6 1.1-.6 2.7L21.5 12l-1.2 2.5.6 2.7-2.6 1.1-1.1 2.6-2.7-.6L12 21.5 9.5 20.3l-2.7.6-1.1-2.6-2.6-1.1.6-2.7L2.5 12l1.2-2.5-.6-2.7 2.6-1.1 1.1-2.6 2.7.6z"/><path fill="#fff" d="m10.7 15.6-3-3 1.4-1.4 1.6 1.6 4.2-4.2 1.4 1.4z"/></svg></span>';
}

// ---------- Single player: one song/video at a time ----------
// hariza-single-player
document.addEventListener('play', (event) => {
  const current = event.target;
  if (!(current instanceof HTMLMediaElement)) return;
  document.querySelectorAll('audio, video').forEach(media => {
    if (media !== current && !media.paused) media.pause();
  });
}, true);

// ---------- Invite Friends ----------
const INVITE_REF_KEY = 'hariza-invite-ref';
function inviteLinkFor(username) {
  return 'https://hariza-social.vercel.app/?ref=' + encodeURIComponent(username || '');
}
function inviteTextFor(username) {
  return t('inviteShareText') + inviteLinkFor(username);
}
function storedInviteRef() {
  try { return sessionStorage.getItem(INVITE_REF_KEY) || ''; } catch { return ''; }
}
async function initInviteRef() {
  try {
    const ref = (new URLSearchParams(location.search).get('ref') || '').trim().toLowerCase().replace(/^@/, '');
    if (/^[a-z0-9._]{3,30}$/.test(ref)) sessionStorage.setItem(INVITE_REF_KEY, ref);
  } catch {}
  const ref = storedInviteRef();
  if (!ref || token) return;
  try {
    const data = await api('/api/invite/' + encodeURIComponent(ref));
    if (data.inviter && data.inviter.username) {
      const banner = $('inviteBanner');
      banner.textContent = '🎁 @' + data.inviter.username + t('inviteBannerText');
      banner.classList.remove('hidden');
      showAuthForm('signup');
    }
  } catch { /* invalid ref: no banner, signup works normally */ }
}
const INVITE_BADGE_ICONS = { bronze: '🥉', silver: '🥈', gold: '🥇', diamond: '💎', platinum: '🏆', ruby: '♦️', bluetick: '☑️' };
function inviteBadgeHtml(u) {
  if (!u || !u.inviteBadge) return '';
  const b = u.inviteBadge;
  return ' <span class="invite-badge invite-badge-' + escapeHtml(b.key) + '" title="' + escapeHtml(b.name) + ' — ' + (u.inviteCount || 0) + ' invites">' + (INVITE_BADGE_ICONS[b.key] || '🎁') + ' ' + escapeHtml(b.name) + '</span>';
}
function inviteRingClass(u) {
  if (!u || !u.inviteBadge) return '';
  return u.inviteBadge.key === 'gold' ? ' invite-ring-gold'
    : u.inviteBadge.key === 'diamond' ? ' invite-ring-diamond'
    : u.inviteBadge.key === 'platinum' ? ' invite-ring-platinum'
    : (u.inviteBadge.key === 'ruby' || u.inviteBadge.key === 'bluetick') ? ' invite-ring-ruby' : '';
}
async function loadInviteRewards() {
  const box = $('inviteRewards');
  const list = $('topInvitersList');
  try {
    const mine = await api('/api/invite/me');
    const count = mine.inviteCount || 0;
    const badgeText = mine.inviteBadge ? (INVITE_BADGE_ICONS[mine.inviteBadge.key] || '🎁') + ' ' + mine.inviteBadge.name : t('noBadgeYet');
    const progress = mine.nextMilestone
      ? count + ' ' + t('invitesWord') + ' — ' + mine.nextMilestone.remaining + t('inviteMoreFor') + mine.nextMilestone.name
      : count + ' ' + t('invitesWord') + t('highestBadge');
    box.innerHTML = '<strong>' + escapeHtml(t('inviteRewardsTitle')) + '</strong><p>' + escapeHtml(t('inviteRewardsBody')) + '</p><p>' + escapeHtml(t('inviteEarned')) + fmtCoins(mine.referralCoinsEarned || 0) + ' ' + escapeHtml(t('coinsWord')) + '</p><p>' + escapeHtml(progress) + '</p><p class="invite-current-badge">' + escapeHtml(badgeText) + '</p><p class="muted">' + escapeHtml(t('badgesWord')) + ': 5 Bronze · 10 Silver · 25 Gold · 50 Diamond · 100 Platinum · 500 Ruby Inviter · 1000 Blue Tick Eligible</p>';
    if (me) { me.inviteCount = count; me.inviteBadge = mine.inviteBadge; me.blueTickEligible = mine.blueTickEligible; me.blueTickProgress = mine.blueTickProgress; me.verificationStatus = mine.verificationStatus; me.verified = mine.verified; }
    renderVerificationBox($('inviteVerification'));
  } catch { box.innerHTML = ''; }
  try {
    const data = await api('/api/invite/top');
    const top = data.topInviters || [];
    list.innerHTML = top.length ? top.map((u, i) =>
      '<button type="button" class="top-inviter-row" data-user-profile="' + escapeHtml(u.id) + '">' +
      '<span class="top-inviter-rank">' + (i + 1) + '</span>' +
      (u.profilePicUrl ? '<img class="top-inviter-dp" src="' + escapeHtml(u.profilePicUrl) + '" alt="">' : '<span class="top-inviter-dp top-inviter-initial">' + escapeHtml((u.name || 'H')[0].toUpperCase()) + '</span>') +
      '<span class="top-inviter-main"><strong>' + escapeHtml(u.name) + '</strong>' + verifiedBadge(u) + inviteBadgeHtml(u) + '<small>@' + escapeHtml(u.username) + '</small></span>' +
      '<strong class="top-inviter-count">' + (u.inviteCount || 0)  + ' ' + escapeHtml(t('invitesWord')) + '</strong></button>').join('')
      : '<p class="muted">' + escapeHtml(t('noInvitesYet')) + '</p>';
    list.querySelectorAll('[data-user-profile]').forEach(btn => { btn.onclick = () => { closeInviteFriends(); openUserProfile(btn.dataset.userProfile); }; });
  } catch { list.innerHTML = '<p class="muted">' + escapeHtml(t('topInvitersFail')) + '</p>'; }
}
function fmtCount(n) { return Number(n || 0).toLocaleString('en-US'); }
function blueTickPathsHtml() {
  const p = me && me.blueTickProgress;
  if (!p) return '<p class="muted">Path 1: 1,000 invites. Path 2: 50,000 followers + 500,000 likes + 30 posts/reels + 30-day account + complete profile.</p>';
  const ip = p.invitePath, cp = p.creatorPath;
  return '<div class="bluetick-paths">' +
    '<p><strong>☑️ Blue Tick — Path 1: Invites</strong><br><span class="muted">' + fmtCount(ip.invites) + ' / ' + fmtCount(ip.required) + ' invites' + (ip.complete ? ' — complete ✅' : ' (' + fmtCount(ip.remaining) + ' more needed)') + '</span></p>' +
    '<p><strong>☑️ Blue Tick — Path 2: Creator</strong><br><span class="muted">' +
    fmtCount(cp.followers) + ' / ' + fmtCount(cp.required.followers) + ' followers · ' +
    fmtCount(cp.totalLikes) + ' / ' + fmtCount(cp.required.totalLikes) + ' likes · ' +
    cp.posts + ' / ' + cp.required.posts + ' posts/reels · ' +
    cp.accountAgeDays + ' / ' + cp.required.accountAgeDays + ' days account age · ' +
    'profile ' + (cp.profileComplete ? 'complete ✅' : 'incomplete (add profile picture and bio)') +
    (cp.complete ? ' — complete ✅' : '') + '</span></p></div>';
}
function verificationBoxHtml() {
  if (!me) return '';
  // v102: tick naam ke saath icon ki surat mein nazar aata hai, is liye
  // blue tick wala likha label profile par nahi dikhana.
  if (me.verified) return '';
  if (me.verificationStatus === 'pending') return '<p class="invite-current-badge">☑️ Blue tick request pending approval.</p>' + blueTickPathsHtml();
  if (me.blueTickEligible) return blueTickPathsHtml() +
    '<div class="verification-form"><h4>☑️ Blue Tick Verification</h4>' +
    '<p class="muted">Upload your CNIC front and back photos and take a live face photo with your camera. Your documents are private: only the official HARIZA SOCIAL reviewer can see them, and they are deleted after the decision. The blue tick is given only after approval.</p>' +
    '<label class="invite-label">CNIC front photo <input type="file" accept="image/jpeg,image/png,image/webp" data-vdoc="cnicFront"></label><img class="vdoc-preview hidden" data-vpreview="cnicFront" alt="CNIC front preview">' +
    '<label class="invite-label">CNIC back photo <input type="file" accept="image/jpeg,image/png,image/webp" data-vdoc="cnicBack"></label><img class="vdoc-preview hidden" data-vpreview="cnicBack" alt="CNIC back preview">' +
    '<p class="invite-label">Live face photo</p><video class="vdoc-camera hidden" data-vcamera autoplay playsinline muted></video><img class="vdoc-preview hidden" data-vpreview="selfie" alt="Live face preview">' +
    '<div class="invite-actions"><button type="button" class="secondary" data-vcamera-start>📷 Open Camera</button><button type="button" class="secondary hidden" data-vcamera-capture>📸 Capture Live Photo</button></div>' +
    '<label class="hint"><input type="checkbox" data-vname-confirm> I confirm the name on my CNIC matches my profile name.</label>' +
    '<p class="invite-message" data-vdoc-message role="status"></p>' +
    '<button type="button" class="primary" data-request-bluetick>☑️ Submit Blue Tick Request</button>' +
    (me.verificationStatus === 'rejected' ? '<p class="muted">Your last request was not approved. You can request again.</p>' : '') + '</div>';
  return blueTickPathsHtml() + '<p class="muted">Complete either path to become eligible to request a blue tick. Owner approval is required.</p>';
}
async function imageFileToDocDataUrl(file) {
  if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Please choose a JPG, PNG or WebP image.');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = url; });
    const scale = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally { URL.revokeObjectURL(url); }
}
function renderVerificationBox(el) {
  if (!el) return;
  el.innerHTML = verificationBoxHtml();
  const docs = { cnicFront: '', cnicBack: '', selfie: '' };
  let cameraStream = null;
  const msg = el.querySelector('[data-vdoc-message]');
  const showMsg = (t) => { if (msg) msg.textContent = t; };
  const setPreview = (key, dataUrl) => {
    docs[key] = dataUrl;
    const img = el.querySelector('[data-vpreview="' + key + '"]');
    if (img) { img.src = dataUrl; img.classList.remove('hidden'); }
  };
  el.querySelectorAll('[data-vdoc]').forEach(input => {
    input.onchange = async () => {
      try { setPreview(input.dataset.vdoc, await imageFileToDocDataUrl(input.files[0])); showMsg(''); }
      catch (err) { showMsg(err.message || 'Please choose a JPG, PNG or WebP image.'); }
    };
  });
  const video = el.querySelector('[data-vcamera]');
  const captureBtn = el.querySelector('[data-vcamera-capture]');
  const startBtn = el.querySelector('[data-vcamera-start]');
  if (startBtn) startBtn.onclick = async () => {
    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      video.srcObject = cameraStream;
      video.classList.remove('hidden');
      captureBtn.classList.remove('hidden');
      showMsg('Look at the camera, then tap Capture Live Photo.');
    } catch { showMsg('Camera permission is needed for the live face photo. Please allow camera access and try again.'); }
  };
  if (captureBtn) captureBtn.onclick = () => {
    if (!video || !video.videoWidth) { showMsg('Camera is not ready yet. Please wait and try again.'); return; }
    const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    setPreview('selfie', canvas.toDataURL('image/jpeg', 0.82));
    if (cameraStream) cameraStream.getTracks().forEach(t => t.stop());
    video.classList.add('hidden');
    captureBtn.classList.add('hidden');
    showMsg('Live face photo captured.');
  };
  const btn = el.querySelector('[data-request-bluetick]');
  if (btn) btn.onclick = async () => {
    if (!docs.cnicFront || !docs.cnicBack || !docs.selfie) { showMsg('Please add your CNIC front photo, CNIC back photo and live face photo first.'); return; }
    const confirmBox = el.querySelector('[data-vname-confirm]');
    if (!confirmBox || !confirmBox.checked) { showMsg('Please confirm that the name on your CNIC matches your profile name.'); return; }
    btn.disabled = true;
    try {
      await api('/api/verification/request', { method: 'POST', body: { cnicFront: docs.cnicFront, cnicBack: docs.cnicBack, selfie: docs.selfie, nameConfirmed: true } });
      me.verificationStatus = 'pending';
      renderVerificationBox(el);
      renderProfileVerification();
    } catch (err) { btn.disabled = false; showMsg(err.message); }
  };
}
function renderProfileVerification() {
  const el = $('profileVerification');
  if (el) renderVerificationBox(el);
}
function openInviteFriends() {
  if (!me || !me.username) return;
  $('inviteLinkInput').value = inviteLinkFor(me.username);
  $('inviteMessage').textContent = '';
  $('inviteModal').classList.remove('hidden');
  loadInviteRewards();
}
function closeInviteFriends() { $('inviteModal').classList.add('hidden'); }
async function copyInviteLink() {
  const link = $('inviteLinkInput').value;
  try { await navigator.clipboard.writeText(link); }
  catch {
    $('inviteLinkInput').select();
    document.execCommand('copy');
  }
  $('inviteMessage').textContent = 'Link copied';
}
document.querySelectorAll('[data-invite-friends]').forEach(btn => { btn.onclick = openInviteFriends; });
if ($('inviteCloseBtn')) $('inviteCloseBtn').onclick = closeInviteFriends;
if ($('inviteModal')) $('inviteModal').addEventListener('click', (e) => { if (e.target === $('inviteModal')) closeInviteFriends(); });
if ($('inviteCopyBtn')) $('inviteCopyBtn').onclick = copyInviteLink;
if ($('inviteWhatsAppBtn')) $('inviteWhatsAppBtn').onclick = () => {
  if (!me) return;
  window.open('https://wa.me/?text=' + encodeURIComponent(inviteTextFor(me.username)), '_blank', 'noopener');
};
if ($('inviteShareBtn')) $('inviteShareBtn').onclick = async () => {
  if (!me) return;
  const text = inviteTextFor(me.username);
  if (navigator.share) {
    try { await navigator.share({ title: 'HARIZA SOCIAL', text, url: inviteLinkFor(me.username) }); } catch {}
  } else {
    await copyInviteLink();
  }
};

// ---------- Auth ----------
function showAuthForm(which) {
  $('loginForm').classList.toggle('hidden', which !== 'login');
  $('signupForm').classList.toggle('hidden', which !== 'signup');
  $('resetForm').classList.toggle('hidden', which !== 'reset');
  $('tabLogin').classList.toggle('active', which === 'login');
  $('tabSignup').classList.toggle('active', which === 'signup');
  $('authMessage').textContent = '';
}
$('tabLogin').onclick = () => showAuthForm('login');
$('tabSignup').onclick = () => showAuthForm('signup');
$('showReset').onclick = () => showAuthForm('reset');
$('hideReset').onclick = () => showAuthForm('login');
initInviteRef();
$('sendResetCode').onclick = async () => {
  const identifier = $('rsId').value.trim();
  if (!identifier) {
    $('authMessage').textContent = 'Pehle mobile, email ya username likhein.';
    return;
  }
  try {
    const data = await api('/api/password/forgot', { method: 'POST', body: { identifier } });
    $('authMessage').textContent = data.message + ' Code 15 minute chalega.';
  } catch (err) { $('authMessage').textContent = err.message; }
};

// v116: device fingerprint ke liye aam maloomat (server sirf hash rakhta hai,
// asal value store nahi hoti) — fake/multiple ID detection ke liye.
function deviceInfoForSignup() {
  try {
    return {
      screen: (window.screen ? window.screen.width + 'x' + window.screen.height : ''),
      colorDepth: window.screen ? window.screen.colorDepth : '',
      pixelRatio: window.devicePixelRatio || '',
      timezone: (Intl.DateTimeFormat().resolvedOptions().timeZone || ''),
      language: navigator.language || '',
      languages: navigator.languages || [],
      platform: navigator.platform || '',
      hardwareConcurrency: navigator.hardwareConcurrency || '',
      deviceMemory: navigator.deviceMemory || '',
      maxTouchPoints: navigator.maxTouchPoints || 0,
    };
  } catch { return {}; }
}
$('signupForm').onsubmit = async (e) => {
  e.preventDefault();
  try {
    const data = await api('/api/signup', { method: 'POST', body: {
      name: $('suName').value, username: $('suUsername').value,
      mobile: $('suMobile').value, email: $('suEmail').value,
      ref: storedInviteRef(), device: deviceInfoForSignup(),
      password: $('suPassword').value,
    }});
    token = data.token; localStorage.setItem('hariza-token', token);
    try { sessionStorage.removeItem(INVITE_REF_KEY); } catch {}
    const coinBlockedMsgs = {
      vpn: { en: 'Coins were not added because a VPN or proxy was detected. Turn off the VPN and use your real network for coin offers. Fake or multiple IDs do not get coins.',
             ur: 'کوائنز نہیں ملے کیونکہ VPN یا پراکسی کا پتہ چلا ہے۔ کوائن آفر کے لیے VPN بند کر کے اصل نیٹ ورک استعمال کریں۔ جعلی یا متعدد آئی ڈیز پر کوائنز نہیں ملتے۔',
             ar: 'لم تتم إضافة العملات لأنه تم اكتشاف VPN أو بروكسي. أوقف الـVPN واستخدم شبكتك الحقيقية لعروض العملات. الحسابات الوهمية أو المتعددة لا تحصل على عملات.' },
      device: { en: 'Coins were not added because this device was already used for a coin offer, or could not be verified. Fake or multiple IDs do not get coins.',
             ur: 'کوائنز نہیں ملے کیونکہ اس ڈیوائس سے پہلے کوائن آفر لی جا چکی ہے یا تصدیق نہیں ہو سکی۔ جعلی یا متعدد آئی ڈیز پر کوائنز نہیں ملتے۔',
             ar: 'لم تتم إضافة العملات لأن هذا الجهاز استُخدم من قبل لعرض العملات أو تعذّر التحقق منه. الحسابات الوهمية أو المتعددة لا تحصل على عملات.' },
      network: { en: 'Coins were not added because this network was already used for a coin offer, or could not be verified. Fake or multiple IDs and VPN do not get coins.',
             ur: 'کوائنز نہیں ملے کیونکہ اس نیٹ ورک سے پہلے کوائن آفر لی جا چکی ہے یا تصدیق نہیں ہو سکی۔ جعلی یا متعدد آئی ڈیز اور VPN پر کوائنز نہیں ملتے۔',
             ar: 'لم تتم إضافة العملات لأن هذه الشبكة استُخدمت من قبل لعرض العملات أو تعذّر التحقق منها. الحسابات الوهمية أو المتعددة والـVPN لا تحصل على عملات.' },
    };
    const coinMsg = data.coinsBlocked
      ? ((coinBlockedMsgs[data.coinsBlockReason] || coinBlockedMsgs.network)[currentLang()] || '')
      : (t('signupJoinCoins') + (data.referralCoins ? t('signupReferCoins') : ''));
    alert(t('accountCreated') + coinMsg + t('coinValueLine') + ' ' + t('recoveryCodeLine') + data.recoveryCode + t('recoverySaveLine'));
    enterApp(data.user);
  } catch (err) { $('authMessage').textContent = err.message; }
};

$('loginForm').onsubmit = async (e) => {
  e.preventDefault();
  try {
    const data = await api('/api/login', { method: 'POST', body: {
      identifier: $('loginId').value, password: $('loginPassword').value,
    }});
    token = data.token; localStorage.setItem('hariza-token', token);
    enterApp(data.user);
  } catch (err) { $('authMessage').textContent = err.message; }
};

$('resetForm').onsubmit = async (e) => {
  e.preventDefault();
  try {
    const data = await api('/api/password/reset', { method: 'POST', body: {
      identifier: $('rsId').value, recoveryCode: $('rsCode').value,
      newPassword: $('rsPassword').value,
    }});
    alert('Password changed. Your new recovery code is: ' + data.recoveryCode);
    showAuthForm('login');
  } catch (err) { $('authMessage').textContent = err.message; }
};

// ---------- App shell ----------
let pendingLiveOpened = false;
// v121: upar wallet coins balance hamesha taaza nazar aaye
async function refreshTopCoins(){ try{ const d=await api('/api/wallet'); setCoinBalances(d.coins); }catch{} }
function enterApp(user) {
  me = user;
  $('authView').classList.add('hidden');
  $('appView').classList.remove('hidden');
  renderProfile();
  // v109: app/APK khulte hi TikTok ki tarah Reels full-screen pehle khule,
  // pehli video khud chale (muted autoplay, tap par awaz), swipe se agli.
  // Live deep-link ho to Live hi khulega, warna default Reels hai.
  const liveIdEarly = (new URLSearchParams(location.search).get('live') || '').trim();
  if (!liveIdEarly) {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.page === 'reels'));
    ['home','explore','create','reels','album','edit','status-create','create-group','group','settings','notifications','chat','camera','live','wallet','profile','userprofile']
      .forEach(page => $('page-' + page).classList.toggle('hidden', page !== 'reels'));
    document.body.classList.remove('profile-focus');
  }
  loadFeed();
  // v123 speed: Explore/Profile startup par load nahi hote; woh page khulne par load honge.
  setTimeout(() => { if (token) refreshTopCoins(); }, 900);
  const liveId = (new URLSearchParams(location.search).get('live') || '').trim();
  if (liveId && !pendingLiveOpened) {
    pendingLiveOpened = true;
    setTimeout(() => {
      if (typeof watchLive === 'function') {
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        ['home','explore','create','reels','album','edit','status-create','create-group','group','settings','notifications','chat','camera','live','wallet','profile','userprofile']
          .forEach(page => $('page-' + page).classList.toggle('hidden', page !== 'live'));
        watchLive(liveId);
      }
    }, 0);
  }
}
function leaveApp() {
  token = ''; me = null;
  localStorage.removeItem('hariza-token');
  $('appView').classList.add('hidden');
  $('authView').classList.remove('hidden');
  showAuthForm('login');
}

document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b === btn));
    ['home', 'explore', 'create', 'reels', 'album', 'edit', 'status-create', 'create-group', 'group', 'settings', 'notifications', 'chat', 'camera', 'live', 'wallet', 'profile', 'userprofile'].forEach(page => {
      $('page-' + page).classList.toggle('hidden', page !== btn.dataset.page);
    });
    if (btn.dataset.page === 'home' || btn.dataset.page === 'reels') loadFeed({ cached: true });
    if (btn.dataset.page === 'explore') loadExplore();
    document.body.classList.toggle('profile-focus', btn.dataset.page === 'profile');
    if (btn.dataset.page === 'profile') { window.scrollTo(0, 0); refreshMe(); loadProfilePosts(); }
  };
});

$('liveBtn').onclick = () => {
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  ['home', 'explore', 'create', 'reels', 'album', 'edit', 'status-create', 'create-group', 'group', 'settings', 'notifications', 'chat', 'camera', 'live', 'wallet', 'profile', 'userprofile'].forEach(page => {
    $('page-' + page).classList.toggle('hidden', page !== 'live');
  });
  renderProfile();
  if (typeof loadLives === 'function') loadLives();
  // v92: camera samne ho, title screen nahi. Setup panel band rehta hai,
  // side Settings se khulta hai.
  closeLiveSetupPanel();
  if (!cameraStream && typeof startCamera === 'function') {
    startCamera($('livePreview'))
      .then(() => { $('liveStatus').textContent = cameraStatusText(); })
      .catch(() => { $('liveStatus').textContent = t('cameraPermission'); });
  }
};

const HARIZA_THEMES = ['navy', 'light', 'kashmir', 'emerald', 'maroon', 'purple', 'rose', 'sunset', 'teal', 'blackgold', 'pink', 'royal', 'mint', 'coffee'];
function applyTheme(theme) {
  const selected = HARIZA_THEMES.includes(theme) ? theme : 'navy';
  document.body.dataset.theme = selected;
  document.body.classList.toggle('light', selected === 'light');
  localStorage.setItem('hariza-theme', selected);
  $('themeSelect').value = selected;
  $('themeToggle').textContent = selected === 'light' ? '☀️' : '🎨';
}
$('themeToggle').onclick = () => {
  const current = document.body.dataset.theme || 'navy';
  const next = HARIZA_THEMES[(HARIZA_THEMES.indexOf(current) + 1) % HARIZA_THEMES.length];
  applyTheme(next);
};
$('themeSelect').onchange = (e) => applyTheme(e.target.value);
$('languageSelect').onchange = (e) => applyLanguage(e.target.value);


// v97: purani video na chale to kali screen nahi - saaf wajah, Retry,
// aur owner ke liye wohi video dobara upload karke restore karna
// (purani Blob storage blocked hai; nayi storage par wohi key).
function videoErrorOverlayHtml(postId, own) {
  return `<div class="video-error hidden" data-video-error>
    <p>${escapeHtml(t('videoUnavailable'))}</p>
    <button type="button" class="secondary" data-video-retry>${escapeHtml(t('retryWord'))}</button>
    ${own ? `<button type="button" class="primary" data-video-restore="${escapeHtml(postId)}">${escapeHtml(t('restoreVideo'))}</button>
    <input type="file" class="hidden" data-video-restore-file accept="video/mp4,video/webm,video/quicktime">` : ''}
  </div>`;
}
document.addEventListener('error', function (e) {
  const v = e.target;
  if (!v || v.tagName !== 'VIDEO') return;
  if (!v.classList.contains('reel-video') && !v.classList.contains('feed-video')) return;
  const wrap = v.closest('[data-reel-slide]') || v.closest('.post-media');
  const box = wrap && wrap.querySelector('[data-video-error]');
  if (box) box.classList.remove('hidden');
}, true);
document.addEventListener('click', async function (e) {
  const retry = e.target.closest && e.target.closest('[data-video-retry]');
  const restore = e.target.closest && e.target.closest('[data-video-restore]');
  if (retry) {
    const wrap = retry.closest('[data-reel-slide]') || retry.closest('.post-media');
    const v = wrap && wrap.querySelector('video');
    const box = wrap && wrap.querySelector('[data-video-error]');
    if (box) box.classList.add('hidden');
    if (v) { v.load(); v.play().catch(() => {}); }
    return;
  }
  if (restore) {
    const box = restore.closest('[data-video-error]');
    const input = box && box.querySelector('[data-video-restore-file]');
    if (input) input.click();
  }
});
document.addEventListener('change', async function (e) {
  const input = e.target;
  if (!input || !input.matches || !input.matches('[data-video-restore-file]')) return;
  const file = input.files && input.files[0];
  const box = input.closest('[data-video-error]');
  const btn = box && box.querySelector('[data-video-restore]');
  if (!file || !btn) return;
  const postId = btn.dataset.videoRestore;
  btn.disabled = true;
  try {
    const mime = normalizeMimeClient(file.type);
    const showRestoreProgress = loaded => {
      btn.textContent = t('restoringVideo').replace('{n}', Math.min(100, Math.round(loaded / file.size * 100)));
    };
    let done;
    try {
      const presign = await api('/api/media/restore-presign', { method: 'POST', body: {
        postId, mime, size: file.size, name: file.name,
      }});
      const signedMime = presign.contentType || mime;
      await xhrPutFile(presign.uploadUrl, file, showRestoreProgress, null, signedMime);
      done = await api('/api/media/restore-complete', { method: 'POST', body: {
        postId, mime: signedMime, size: file.size, name: file.name,
      }});
    } catch (directErr) {
      // v103: presign PUT fail (403 SignatureDoesNotMatch) to wohi
      // file server chunks se restore karo - server Tigris par
      // likhta hai, browser signature ka masla hi nahi rehta.
      const up = await serverChunkUpload(file, 'video', showRestoreProgress, null);
      done = await api('/api/media/restore-server-complete', { method: 'POST', body: {
        postId, mime: up.mime, size: file.size, name: file.name,
        uploadId: up.uploadId, totalChunks: up.totalChunks,
      }});
    }
    const wrap = box.closest('[data-reel-slide]') || box.closest('.post-media');
    const v = wrap && wrap.querySelector('video');
    btn.textContent = t('videoRestored');
    if (v) { v.src = done.media.url + '?v=' + Date.now(); v.load(); v.play().catch(() => {}); }
    setTimeout(() => box.classList.add('hidden'), 1200);
  } catch (err) {
    btn.disabled = false;
    btn.textContent = t('restoreVideo');
    alert(err.message || t('uploadFailed'));
  }
  input.value = '';
});

// ---------- Feed / posts ----------
function mediaHtml(p) {
  if (!p.mediaUrl || !p.mediaType) return '';
  const url = escapeHtml(p.mediaUrl);
  if (p.mediaType === 'image') {
    const song = p.audioUrl
      ? `<div class="song-card"><div class="song-disc">🎵</div>
          <strong>${escapeHtml(p.audioName || 'Song')}</strong>
          <audio src="${escapeHtml(p.audioUrl)}" controls preload="metadata"></audio></div>`
      : '';
    return `<div class="post-media"><img src="${url}" alt="${escapeHtml(p.title || 'HARIZA SOCIAL picture')}" loading="lazy">${song}</div>`;
  }
  if (p.mediaType === 'video') {
    const song = p.audioUrl
      ? `<div class="song-card"><div class="song-disc">🎵</div>
          <strong>${escapeHtml(p.audioName || 'App Song')}</strong>
          <audio src="${escapeHtml(p.audioUrl)}" controls preload="metadata"></audio></div>`
      : '';
    return `<div class="post-media"><video class="feed-video" src="${url}" controls playsinline muted loop preload="none"></video><button type="button" class="video-mute-btn" data-video-mute>🔇</button>${videoErrorOverlayHtml(p.id, !!(me && p.author && p.author.id === me.id))}${song}</div>`;
  }
  if (p.mediaType === 'audio') {
    return `<div class="post-media song-card"><div class="song-disc">🎵</div>
      <strong>${escapeHtml(p.title || p.mediaName || 'Song')}</strong>
      <audio src="${url}" controls preload="metadata"></audio></div>`;
  }
  return '';
}

const postDataById = {};
function avatarHtml(user) {
  const ring = (typeof inviteRingClass === 'function') ? inviteRingClass(user) : '';
  const initial = escapeHtml((((user && user.name) || 'H').trim()[0] || 'H').toUpperCase());
  // v94: DP load na ho to "DP" alt text ki jagah pehla harf nazar aaye.
  if (user && user.profilePicUrl) return `<div class="avatar${ring}"><span class="avatar-initial">${initial}</span><img src="${escapeHtml(user.profilePicUrl)}" alt="" data-dp-initial="${initial}" onerror="this.remove()" style="width:100%;height:100%;object-fit:cover;border-radius:50%"></div>`;
  return `<div class="avatar${ring}">${initial}</div>`;
}
// v94: kisi bhi jagah DP/cover image fail ho to tooti tasveer/"DP" text
// na dikhe — DP par harf, cover gayab.
document.addEventListener('error', function (e) {
  const img = e.target;
  if (!img || img.tagName !== 'IMG') return;
  if (img.id === 'coverImg' || img.classList.contains('profile-cover')) { img.style.display = 'none'; return; }
  const initial = img.getAttribute && img.getAttribute('data-dp-initial');
  if (initial && img.parentNode) {
    const span = document.createElement('span');
    span.className = 'avatar-initial'; span.textContent = initial;
    img.replaceWith(span);
  }
}, true);
// ---------- Professional comment composer: emoji, sticker, picture, voice ----------
const COMMENT_EMOJIS=['😀','😂','🥰','😍','😎','😭','😡','👍','👏','🙏','❤️','💙','💛','🔥','🎉','🌹','☕','🌧️','❄️','🏔️','🕌','🤲','✨','💯','😴','🤔','😜','🥳','😇','🫶'];
const COMMENT_STICKERS=['🥰','😂','😍','🤲','❤️','🔥','🎉','🌹','☕','❄️','✨','💛','🌙','⭐','🫶','👍','👏','🙏','😎','🥳'];
const COMMENT_MEDIA_MAX=10*1024*1024;
function commentFormError(form,msg){
  const el=form?form.querySelector('.comment-error'):null;
  if(!el)return;
  if(msg){el.textContent=msg;el.classList.remove('hidden')}else{el.textContent='';el.classList.add('hidden')}
}
function insertEmojiAtCursor(input,emoji){
  if(!input)return;
  const start=input.selectionStart==null?input.value.length:input.selectionStart;
  const end=input.selectionEnd==null?start:input.selectionEnd;
  input.value=input.value.slice(0,start)+emoji+input.value.slice(end);
  const pos=start+emoji.length;
  input.focus();try{input.setSelectionRange(pos,pos)}catch{}
}
function clearCommentAttachment(form){
  if(form._pendingUrl)URL.revokeObjectURL(form._pendingUrl);
  form._pendingMedia=null;form._pendingUrl='';
  const prev=form.querySelector('.comment-attach-preview');
  if(prev){prev.innerHTML='';prev.classList.add('hidden')}
  const file=form.querySelector('.comment-file');if(file)file.value='';
}
function showCommentAttachment(form,kind,file,url,label){
  clearCommentAttachment(form);
  form._pendingMedia={kind,file};form._pendingUrl=url;
  const prev=form.querySelector('.comment-attach-preview');
  if(!prev)return;
  prev.innerHTML=(kind==='image'
    ?'<img class="comment-attach-thumb" src="'+url+'" alt="Picture preview">'
    :'<audio controls preload="metadata" src="'+url+'"></audio>')
    +'<span>'+escapeHtml(label)+'</span><button type="button" class="secondary comment-attach-remove">Remove</button>';
  prev.classList.remove('hidden');
  prev.querySelector('.comment-attach-remove').onclick=()=>{clearCommentAttachment(form);commentFormError(form,'')};
}
// v88: direct upload to S3-compatible storage via presigned PUT URL.
// Progress + cancel supported; secret keys never reach the browser.
function xhrPutFile(url, file, onProgress, signal, signedContentType) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    // v101: exact wohi content-type jo server ne sign ki thi.
    xhr.setRequestHeader('Content-Type', signedContentType || normalizeMimeClient(file.type));
    xhr.upload.onprogress = e => { if (onProgress && e.lengthComputable) onProgress(e.loaded); };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error('Storage upload failed (' + xhr.status + '). ' + String(xhr.responseText || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160)));
    };
    xhr.onerror = () => reject(new Error('Storage upload failed. Check your internet.'));
    xhr.onabort = () => reject(new Error('Upload cancelled.'));
    if (signal) {
      if (signal.aborted) { xhr.abort(); return; }
      signal.addEventListener('abort', () => xhr.abort(), { once: true });
    }
    xhr.send(file);
  });
}
// v103 server-side upload: file 1 MB chunks mein apne server par
// jati hai, server khud Tigris par likhta hai. Browser presign PUT
// (403 SignatureDoesNotMatch) par ye fallback hai - browser ko
// storage signature/CORS/content-type se koi lena dena nahi rehta.
async function serverChunkUpload(file, uploadType, onProgress, signal) {
  const mime = normalizeMimeClient(file.type);
  const start = await api('/api/media/start', { method: 'POST', body: {
    type: uploadType, mime, size: file.size,
  }});
  const chunkSize = start.chunkSize || 1024 * 1024;
  const totalChunks = Math.ceil(file.size / chunkSize);
  for (let i = 0; i < totalChunks; i++) {
    if (signal && signal.aborted) throw new Error('Upload cancelled.');
    const end = Math.min(file.size, (i + 1) * chunkSize);
    const data = await fileChunkBase64(file, i * chunkSize, end);
    await api('/api/media/chunk', { method: 'POST', body: {
      uploadId: start.uploadId, index: i, totalChunks, data,
    }});
    if (onProgress) onProgress(end);
  }
  return { uploadId: start.uploadId, totalChunks, mime };
}
async function serverUploadMedia(file, uploadType, onProgress, signal) {
  const up = await serverChunkUpload(file, uploadType, onProgress, signal);
  const completed = await api('/api/media/complete', { method: 'POST', body: {
    uploadId: up.uploadId, type: uploadType, mime: up.mime,
    size: file.size, totalChunks: up.totalChunks, name: file.name,
  }});
  return completed.media;
}
async function directUploadMedia(file, uploadType, onProgress, signal) {
  const mime = normalizeMimeClient(file.type);
  try {
    const presign = await api('/api/media/presign', { method: 'POST', body: {
      type: uploadType, mime, size: file.size, name: file.name,
    }});
    const signedMime = presign.contentType || mime;
    await xhrPutFile(presign.uploadUrl, file, onProgress, signal, signedMime);
    const completed = await api('/api/media/direct-complete', { method: 'POST', body: {
      pathname: presign.pathname, type: uploadType, mime: signedMime, size: file.size, name: file.name,
    }});
    return completed.media;
  } catch (err) {
    if ((signal && signal.aborted) || /cancel/i.test(err.message || '')) throw err;
    // Presign/direct fail (maslan 403 SignatureDoesNotMatch) to wohi
    // file server chunks se upload karo - user ko dobara try nahi
    // karna padta.
    return serverUploadMedia(file, uploadType, onProgress, signal);
  }
}
async function uploadCommentMedia(file,kind,onProgress){
  const extByMime={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','audio/mpeg':'mp3','audio/mp3':'mp3','audio/wav':'wav','audio/x-wav':'wav','audio/ogg':'ogg','audio/mp4':'m4a','audio/x-m4a':'m4a','audio/aac':'aac','audio/webm':'webm'};
  const ext=extByMime[normalizeMimeClient(file.type)];
  if(!ext)throw new Error('This file type is not supported.');
  const uploadType=kind==='voice'?'audio':'image';
  // v103: direct presign, fail ho to server chunk fallback
  // directUploadMedia ke andar hi hai.
  return directUploadMedia(file, uploadType, loaded => { if(onProgress)onProgress(loaded,file.size); });
}
async function submitComment(form,postId,opts){
  opts=opts||{};
  const input=form.querySelector('input[type="text"]');
  const text=(opts.text!==undefined?opts.text:input.value).trim();
  const parentId=form.dataset.replyTo||'';
  const pending=opts.sticker?null:form._pendingMedia;
  if(!text&&!pending&&!opts.sticker){commentFormError(form,'Write a comment, or add a picture, sticker or voice comment.');return false}
  commentFormError(form,'');
  const sendBtn=form.querySelector('button[type="submit"]');
  if(sendBtn){sendBtn.disabled=true;sendBtn.textContent=pending?'Uploading...':'Sending...'}
  try{
    let media=null,mediaForDisplay=null;
    if(opts.sticker){media={type:'sticker'};mediaForDisplay={type:'sticker',url:''}}
    else if(pending){
      const uploaded=await uploadCommentMedia(pending.file,pending.kind,(loaded,total)=>{
        if(sendBtn)sendBtn.textContent='Uploading '+Math.min(100,Math.round(loaded/total*100))+'%';
      });
      media={type:pending.kind,key:uploaded.key,mime:uploaded.mime,name:uploaded.name,size:uploaded.size};
      mediaForDisplay={type:pending.kind,url:uploaded.url};
    }
    await api('/api/posts/'+postId+'/comments',{method:'POST',body:{text,parentId,media}});
    const slide=form.closest('[data-reel-slide]');
    if(slide){
      appendCommentEl(slide.querySelector('.reel-comments-list'),form,postId,text,parentId,mediaForDisplay);
      const count=slide.querySelector('[data-reel-comment-count]');
      if(count)count.textContent=Number(count.textContent||0)+1;
    }else{
      appendCommentEl(form.closest('.comments'),form,postId,text,parentId,mediaForDisplay);
      const article=form.closest('[data-post]');
      const countBtn=article?article.querySelector('[data-comments-toggle]'):null;
      if(countBtn)countBtn.textContent='💬 '+(Number((countBtn.textContent.match(/\d+/)||[0])[0])+1);
    }
    input.value='';clearCommentAttachment(form);clearReplyMode(form);
    const picker=form.querySelector('.comment-picker');if(picker)picker.classList.add('hidden');
    return true;
  }catch(err){
    commentFormError(form,err.message||'Comment could not be sent. Please try again.');
    return false;
  }finally{
    if(sendBtn){sendBtn.disabled=false;sendBtn.textContent='Send'}
  }
}
function stopCommentRecording(form,keep){
  const rec=form._recorder;if(!rec)return;
  form._recordKeep=!!keep;
  try{if(rec.state!=='inactive')rec.stop()}catch{}
}
async function startCommentRecording(form){
  commentFormError(form,'');
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||typeof MediaRecorder==='undefined'){
    commentFormError(form,'Voice recording is not supported in this browser.');return;
  }
  let stream;
  try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}
  catch(err){
    commentFormError(form,err&&err.name==='NotFoundError'
      ?'No microphone was found on this device.'
      :'Microphone permission was denied. Please allow microphone permission in your browser settings and try again.');
    return;
  }
  const mime=['audio/webm','audio/ogg','audio/mp4'].find(m=>{try{return MediaRecorder.isTypeSupported(m)}catch{return false}})||'';
  const rec=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);
  const chunks=[];form._recorder=rec;form._recordKeep=false;
  const bar=form.querySelector('.comment-record');
  const timeEl=bar?bar.querySelector('.record-time'):null;
  if(bar)bar.classList.remove('hidden');
  const started=Date.now();
  const tick=()=>{
    const sec=Math.floor((Date.now()-started)/1000);
    if(timeEl)timeEl.textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
    if(sec>=60){commentFormError(form,'Voice comments can be up to 60 seconds. Recording stopped.');stopCommentRecording(form,true)}
  };
  tick();form._recordTimer=setInterval(tick,250);
  rec.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};
  rec.onstop=()=>{
    clearInterval(form._recordTimer);
    stream.getTracks().forEach(t=>t.stop());
    if(bar)bar.classList.add('hidden');
    form._recorder=null;
    if(!form._recordKeep||!chunks.length)return;
    const type=(rec.mimeType||mime||'audio/webm').split(';')[0];
    const ext=type==='audio/ogg'?'ogg':type==='audio/mp4'?'m4a':'webm';
    const seconds=Math.max(1,Math.round((Date.now()-started)/1000));
    const file=new File(chunks,'voice-comment.'+ext,{type});
    if(file.size>COMMENT_MEDIA_MAX){commentFormError(form,'Voice comment is larger than 10 MB. Please record a shorter one.');return}
    showCommentAttachment(form,'voice',file,URL.createObjectURL(file),'Voice comment · '+seconds+'s — tap Send');
  };
  rec.start();
}
document.addEventListener('click',(e)=>{
  const imgBtn=e.target.closest('[data-comment-image]');
  if(imgBtn){const v=$('commentImageViewer');if(v){v.querySelector('img').src=imgBtn.dataset.commentImage;v.classList.remove('hidden')}return}
  const tool=e.target.closest('[data-comment-tool]');
  if(tool){
    const form=tool.closest('.comment-form');if(!form)return;
    const picker=form.querySelector('.comment-picker');
    const kind=tool.dataset.commentTool;
    if(kind==='picture'){const f=form.querySelector('.comment-file');if(f)f.click();return}
    if(kind==='voice'){if(form._recorder)stopCommentRecording(form,true);else startCommentRecording(form);return}
    if(!picker)return;
    const items=kind==='emoji'?COMMENT_EMOJIS:COMMENT_STICKERS;
    const alreadyOpen=!picker.classList.contains('hidden')&&picker.dataset.kind===kind;
    if(alreadyOpen){picker.classList.add('hidden');return}
    picker.dataset.kind=kind;
    picker.innerHTML='<div class="comment-picker-head">'+(kind==='emoji'?'Choose an emoji':'Choose a sticker — tap to send')+'</div>'
      +items.map(x=>'<button type="button" class="'+(kind==='sticker'?'comment-sticker-btn':'comment-emoji-btn')+'" data-comment-pick="'+kind+':'+x+'" aria-label="'+(kind==='emoji'?'Insert emoji':'Send sticker')+' '+x+'">'+x+'</button>').join('');
    picker.classList.remove('hidden');
    return;
  }
  const pick=e.target.closest('[data-comment-pick]');
  if(pick){
    const form=pick.closest('.comment-form');if(!form)return;
    const sep=pick.dataset.commentPick.indexOf(':');
    const kind=pick.dataset.commentPick.slice(0,sep),value=pick.dataset.commentPick.slice(sep+1);
    if(kind==='emoji'){insertEmojiAtCursor(form.querySelector('input[type="text"]'),value)}
    else{
      const postId=form.dataset.comment||form.dataset.reelCommentForm;
      const picker=form.querySelector('.comment-picker');if(picker)picker.classList.add('hidden');
      submitComment(form,postId,{text:value,sticker:true});
    }
    return;
  }
  const stopBtn=e.target.closest('.record-stop');
  if(stopBtn){stopCommentRecording(stopBtn.closest('.comment-form'),true);return}
  const cancelBtn=e.target.closest('.record-cancel');
  if(cancelBtn){stopCommentRecording(cancelBtn.closest('.comment-form'),false);return}
});
document.addEventListener('change',(e)=>{
  const fileInput=e.target.closest('.comment-file');if(!fileInput)return;
  const form=fileInput.closest('.comment-form');
  const file=fileInput.files&&fileInput.files[0];if(!form||!file)return;
  commentFormError(form,'');
  if(!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)){
    commentFormError(form,'Only JPG, PNG, WebP or GIF pictures are allowed.');fileInput.value='';return;
  }
  if(file.size>COMMENT_MEDIA_MAX){
    commentFormError(form,'This picture is larger than 10 MB. Please choose a smaller picture.');fileInput.value='';return;
  }
  showCommentAttachment(form,'image',file,URL.createObjectURL(file),file.name+' — tap Send');
});
// TikTok-style threaded comments: parents first, replies nested under them.
function threadedComments(comments){
  const byParent=new Map();
  for(const c of comments||[]){const k=c.parentId||'';if(!byParent.has(k))byParent.set(k,[]);byParent.get(k).push(c)}
  const out=[];const seen=new Set();
  const walk=(parentId,depth)=>{for(const c of byParent.get(parentId)||[]){if(seen.has(c.id))continue;seen.add(c.id);out.push({c,depth});walk(c.id,depth+1)}};
  walk('',0);
  for(const c of comments||[])if(!seen.has(c.id))out.push({c,depth:c.parentId?1:0});
  return out;
}
function commentMediaHtml(c){
  if(c.mediaType==='sticker')return `<div class="comment-sticker" aria-label="Sticker">${escapeHtml(c.text)}</div>`;
  if(c.mediaType==='image'&&c.mediaUrl)return `<div><button type="button" class="comment-image-btn" data-comment-image="${escapeHtml(c.mediaUrl)}" aria-label="View picture full size"><img class="comment-image" src="${escapeHtml(c.mediaUrl)}" alt="Picture comment"></button></div>`;
  if(c.mediaType==='voice'&&c.mediaUrl)return `<div class="comment-voice"><span aria-hidden="true">🎤</span><audio controls preload="metadata" src="${escapeHtml(c.mediaUrl)}"></audio></div>`;
  return '';
}
function commentHtml(c,p,depth){
  const indent=Math.min(depth||0,3)*24;
  const authorId=c.author.id||'';
  const dp=c.author.profilePicUrl?`<img src="${escapeHtml(c.author.profilePicUrl)}" alt="" data-dp-initial="${escapeHtml(((c.author.name||'H')[0]||'H').toUpperCase())}">`:escapeHtml(((c.author.name||'H')[0]||'H').toUpperCase());
  return `<div class="comment${depth?' comment-nested':''}" data-comment-id="${escapeHtml(c.id)}" style="margin-left:${indent}px"><span class="comment-head"><button type="button" class="comment-dp" data-user-profile="${escapeHtml(authorId)}" aria-label="Open ${escapeHtml(c.author.name)} profile">${dp}</button><span><button type="button" class="comment-author" data-user-profile="${escapeHtml(authorId)}"><strong>${escapeHtml(c.author.name)}</strong></button>${verifiedBadge(c.author)} <button type="button" class="comment-username" data-user-profile="${escapeHtml(authorId)}">@${escapeHtml(c.author.username||'')}</button></span></span> ${c.mediaType==='sticker'?'':mentionHtml(c.text,c.mentions)}${commentMediaHtml(c)}
      <div><button type="button" data-comment-like="${escapeHtml(c.id)}">${c.likedByMe ? '❤️' : '🤍'} ${c.likes || 0}</button>
      <button type="button" data-comment-reply="${escapeHtml(c.id)}" data-post-id="${escapeHtml(p.id)}" data-reply-username="${escapeHtml(c.author.username||c.author.name||'')}">Reply</button>
      <button type="button" data-video-reply="${escapeHtml(c.id)}" data-post-id="${escapeHtml(p.id)}">${escapeHtml(t('videoReply'))}</button>
      ${me && (c.author.id === me.id || p.author.id === me.id) ? `<button type="button" data-comment-delete="${escapeHtml(c.id)}">Delete</button>` : ''}
      ${me && c.author.id !== me.id ? `<button type="button" data-report-comment="${escapeHtml(c.id)}">⚠️ Report</button>` : ''}</div></div>`;
}
function commentsHtml(p){return threadedComments(p.comments||[]).map(({c,depth})=>commentHtml(c,p,depth)).join('')}
function setReplyMode(form,parentId,username){
  if(!form)return;
  form.dataset.replyTo=parentId||'';form.dataset.replyUsername=username||'';
  const bar=form.querySelector('.replying-bar');
  if(bar){bar.classList.remove('hidden');const label=bar.querySelector('.replying-label');if(label)label.textContent='Replying to @'+(username||'user')}
  const input=form.querySelector('input');if(input){input.placeholder='Write a reply...';input.focus()}
}
function clearReplyMode(form){
  if(!form)return;
  delete form.dataset.replyTo;delete form.dataset.replyUsername;
  const bar=form.querySelector('.replying-bar');if(bar)bar.classList.add('hidden');
  const input=form.querySelector('input');if(input)input.placeholder='Write a comment...';
}
function appendCommentEl(container,form,postId,text,parentId,media){
  if(!container)return;
  const empty=container.querySelector('.empty');if(empty)empty.remove();
  const div=document.createElement('div');
  div.className='comment'+(parentId?' comment-nested':'');
  if(parentId)div.style.marginLeft='24px';
  const fake={text,mediaType:media?media.type:'',mediaUrl:media?media.url||'':''};
  const dp=me&&me.profilePicUrl?'<img src="'+escapeHtml(me.profilePicUrl)+'" alt="">':escapeHtml(((me&&me.name||'Y')[0]||'Y').toUpperCase());
  div.innerHTML='<span class="comment-head"><button type="button" class="comment-dp" data-user-profile="'+escapeHtml(me?me.id:'')+'" aria-label="Open your profile">'+dp+'</button><span><button type="button" class="comment-author" data-user-profile="'+escapeHtml(me?me.id:'')+'"><strong>'+escapeHtml(me?me.name:'You')+'</strong></button> <button type="button" class="comment-username" data-user-profile="'+escapeHtml(me?me.id:'')+'">@'+escapeHtml(me?me.username||'':'')+'</button></span></span> '+(fake.mediaType==='sticker'?'':escapeHtml(text))+commentMediaHtml(fake);
  const parentEl=parentId?container.querySelector('[data-comment-id="'+parentId+'"]'):null;
  if(parentEl&&parentEl.nextSibling)container.insertBefore(div,parentEl.nextSibling);
  else if(parentEl)container.appendChild(div);
  else if(form&&form.parentNode===container)container.insertBefore(div,form);
  else container.appendChild(div);
  div.scrollIntoView({block:'nearest'});
}
// Reply + cancel via delegation so newly added comments work too. No prompt().
document.addEventListener('click',(e)=>{
  const replyBtn=e.target.closest('[data-comment-reply]');
  if(replyBtn){
    const panel=replyBtn.closest('.reel-comments,.comments');
    const form=panel?panel.querySelector('.comment-form'):null;
    if(form)setReplyMode(form,replyBtn.dataset.commentReply,replyBtn.dataset.replyUsername);
    return;
  }
  const cancelBtn=e.target.closest('.reply-cancel');
  if(cancelBtn){const form=cancelBtn.closest('.comment-form');clearReplyMode(form);const input=form&&form.querySelector('input');if(input)input.focus()}
});
function followBtnLabel(u){return u&&u.followedByMe?'Following':u&&u.followRequested?'Requested':'Follow'}
function followBtnClass(u){return u&&(u.followedByMe||u.followRequested)?'following':''}
// v104: har post/reel/video par views. Screen par aadha nazar aane par
// 1 second baad ek dafa view bheja jata hai; server bhi din mein ek hi ginta hai.
const countedViewsThisSession = new Set();
function viewsLabel(p){ const n = Number(p.views||0); const w = (typeof t==='function' && t('viewsWord') && t('viewsWord')!=='viewsWord') ? t('viewsWord') : 'views'; return '👁 ' + (typeof formatCompactCount==='function'?formatCompactCount(n):n) + ' ' + w; }
function markPostViewed(id){
  if(!id || countedViewsThisSession.has(id)) return;
  countedViewsThisSession.add(id);
  api('/api/posts/'+encodeURIComponent(id)+'/view',{method:'POST',body:'{}'}).then(r=>{
    if(r && typeof r.views==='number'){
      document.querySelectorAll('[data-views-for="'+id+'"]').forEach(el=>{ el.textContent = viewsLabel({views:r.views}); });
      const p = postDataById[id]; if(p) p.views = r.views;
    }
  }).catch(()=>{});
}
const postViewObserver = ('IntersectionObserver' in window) ? new IntersectionObserver(entries=>{
  entries.forEach(en=>{
    const id = en.target.dataset.post || en.target.dataset.postId;
    if(en.isIntersecting && en.intersectionRatio >= 0.5){
      en.target._viewTimer = setTimeout(()=>markPostViewed(id), 1000);
    } else if(en.target._viewTimer){ clearTimeout(en.target._viewTimer); }
  });
},{threshold:[0.5]}) : null;
function observePostViews(root){
  if(!postViewObserver) return;
  (root||document).querySelectorAll('[data-post],[data-reel-slide]').forEach(el=>postViewObserver.observe(el));
}
const postViewMutation = ('MutationObserver' in window) ? new MutationObserver(()=>observePostViews(document)) : null;
if(postViewMutation && document.body) postViewMutation.observe(document.body,{childList:true,subtree:true});
// v107: TikTok-style video reply. pendingVideoReply holds the comment
// being answered while the composer is open; the published Reel carries
// a comment-sticker overlay that links back to the original post.
let pendingVideoReply = null;
function replyStickerHtml(p, overlay) {
  if (!p.replyTo) return '';
  const r = p.replyTo;
  return `<button type="button" class="reply-sticker${overlay ? ' reply-sticker-overlay' : ''}" data-open-original="${escapeHtml(r.postId)}" data-original-comment="${escapeHtml(r.commentId)}" aria-label="${escapeHtml(t('viewOriginal'))}">
    <span class="reply-sticker-head">↩️ @${escapeHtml(r.authorUsername || '')} · ${escapeHtml(r.authorName || '')}</span>
    <span class="reply-sticker-text">${escapeHtml(r.text || '')}</span>
    <span class="reply-sticker-link">${escapeHtml(t('viewOriginal'))} ›</span>
  </button>`;
}
function showVideoReplyBanner() {
  let bar = document.getElementById('videoReplyBanner');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'videoReplyBanner'; bar.className = 'video-reply-banner hidden';
    const form = document.getElementById('createForm');
    if (form) form.insertBefore(bar, form.firstChild);
  }
  if (!pendingVideoReply) { bar.classList.add('hidden'); bar.innerHTML = ''; return; }
  bar.classList.remove('hidden');
  bar.innerHTML = `<span>🎥 ${escapeHtml(t('replyingWithVideo'))} <strong>@${escapeHtml(pendingVideoReply.username || '')}</strong>: “${escapeHtml(pendingVideoReply.text || '')}”</span>`
    + `<button type="button" class="secondary" data-cancel-video-reply aria-label="Cancel">✕</button>`;
}
document.addEventListener('click', (e) => {
  const vr = e.target.closest('[data-video-reply]');
  if (vr) {
    const post = postDataById[vr.dataset.postId];
    const comment = post && (post.comments || []).find(c => c.id === vr.dataset.videoReply);
    pendingVideoReply = { commentId: vr.dataset.videoReply, postId: vr.dataset.postId,
      username: comment ? (comment.author.username || '') : '',
      text: comment ? (comment.mediaType === 'image' ? '🖼️' : comment.mediaType === 'voice' ? '🎤' : comment.text || '') : '' };
    openComposer('video', 'reel');
    showVideoReplyBanner();
    return;
  }
  if (e.target.closest('[data-cancel-video-reply]')) { pendingVideoReply = null; showVideoReplyBanner(); return; }
  const orig = e.target.closest('[data-open-original]');
  if (orig && orig.dataset.openOriginal) {
    openNotificationPost({ postId: orig.dataset.openOriginal, data: { commentId: orig.dataset.originalComment || '' } });
  }
});
function postHtml(p) {
  postDataById[p.id] = p;
  const comments = commentsHtml(p);
  return `<article class="post" data-post="${p.id}">
    <div class="post-head">
      <button type="button" data-user-profile="${p.author.id}" style="background:none;border:none;color:inherit;padding:0">${avatarHtml(p.author)}</button>
      <div><button type="button" data-user-profile="${p.author.id}" style="background:none;border:none;color:inherit;padding:0;font:inherit"><strong>${escapeHtml(p.author.name)}</strong></button>${verifiedBadge(p.author)}
      <div class="muted">@${escapeHtml(p.author.username)}</div></div>${me && p.author.id!==me.id?`<button type="button" class="follow-btn ${followBtnClass(p.author)}" data-post-follow="${p.author.id}">${followBtnLabel(p.author)}</button>`:''}
      <details class="post-menu"><summary>...</summary><div class="own-post-actions">
        <span class="muted">${p.audience === 'only_me' ? '🔒 Only Me' : p.audience === 'followers' ? '👥 Followers' : '🌍 Public'}</span>
        <button type="button" data-save-post="${escapeHtml(p.id)}">${p.savedByMe ? '🔖 Saved' : '🔖 Save'}</button>
        <button type="button" data-share-post="${escapeHtml(p.id)}">↗ Share</button><button type="button" data-fav-post="${escapeHtml(p.id)}">⭐ Favourite</button>
        ${me && p.author.id === me.id
          ? `<button type="button" data-edit-post="${escapeHtml(p.id)}">✏️ Edit</button>
             <button type="button" data-delete-post="${escapeHtml(p.id)}">🗑️ Delete</button>`
          : `<button type="button" data-report-post="${escapeHtml(p.id)}">⚠️ Report</button>`}
      </div></details>
    </div>
    ${p.title ? `<div class="post-title">${mentionHtml(p.title,p.mentions)}</div>` : ''}
    ${replyStickerHtml(p, false)}
    ${mediaHtml(p)}
    ${p.caption ? `<p>${mentionHtml(p.caption,p.mentions)}</p>` : ''}
    ${p.hashtags.length ? `<div class="hashtags">${p.hashtags.map(h => '#' + escapeHtml(h)).join(' ')}</div>` : ''}
    ${p.albumName ? `<div class="location">🎵 Album: ${escapeHtml(p.albumName)}${p.songCategory ? ' · ' + escapeHtml(p.songCategory) : ''}</div>` : ''}
    ${p.location ? `<div class="location">📍 ${escapeHtml(p.location)}</div>` : ''}
    <div class="post-actions">
      <button data-like="${p.id}">${p.likedByMe ? '❤️' : '🤍'} ${p.likes}</button>
      <button type="button" data-comments-toggle="${p.id}">💬 ${p.comments.length}</button><span>↗ ${p.shares||0}</span><span class="post-views" data-views-for="${p.id}">${viewsLabel(p)}</span>
    </div>
    <div class="comments hidden" id="comments-${p.id}">${comments}
      <form class="comment-form" data-comment="${p.id}">
        <div class="replying-bar hidden"><span class="replying-label">Replying to @user</span><button type="button" class="reply-cancel" aria-label="Cancel reply">×</button></div>
<div class="comment-attach-preview hidden"></div>
        <div class="comment-picker hidden"></div>
        <div class="comment-record hidden"><span class="record-dot" aria-hidden="true"></span><span class="record-time">0:00</span><span>Recording voice comment (max 60 seconds)</span><button type="button" class="secondary record-stop">Stop</button><button type="button" class="secondary record-cancel">Cancel</button></div>
        <div class="comment-error hidden" role="alert"></div>
        <div class="comment-toolbar" role="toolbar" aria-label="Comment options">
          <button type="button" data-comment-tool="emoji" title="Add emoji" aria-label="Add emoji">😊<span>Emoji</span></button>
          <button type="button" data-comment-tool="sticker" title="Send a sticker" aria-label="Send a sticker">🎁<span>Sticker</span></button>
          <button type="button" data-comment-tool="picture" title="Add a picture (up to 10 MB)" aria-label="Add a picture">🖼️<span>Picture</span></button>
          <button type="button" data-comment-tool="voice" title="Record a voice comment (up to 60 seconds)" aria-label="Record a voice comment">🎤<span>Voice</span></button>
          <input type="file" class="comment-file hidden" accept="image/jpeg,image/png,image/webp,image/gif" aria-label="Choose a picture">
        </div>
        <input type="text" placeholder="Write a comment..." maxlength="500">
        <button type="submit">Send</button>
      </form>
    </div>
  </article>`;
}

let feedLoadPromise = null;
let feedLoadedAt = 0;
let homeFeedLoaded = false;
let reelsFeedLoaded = false;
function renderHomePosts(homePosts) {
  $('feed').innerHTML = homePosts.length ? homePosts.map(postHtml).join('')
    : '<p class="empty">No posts yet. Create the first post.</p>';
  renderHomeComposer();
  setupFeedAutoplay();
  bindPostActions();
  homeFeedLoaded = true;
}
function renderReelsData(reels, activeLives) {
  activeLives = (activeLives || []).filter(l => l.active && l.hostId !== (me && me.id));
  const reelsBox = $('reelsFeed');
  const prevReelIndex = reelsBox && reelsBox.clientHeight
    ? Math.round(reelsBox.scrollTop / reelsBox.clientHeight) : 0;
  reelsBox.innerHTML = (reels.length || activeLives.length)
    ? buildReelsFeedHtml(reels, activeLives)
    : `<div class="reels-empty"><div class="reels-empty-icon">🎬</div><h3>No Reels yet</h3><p>Be the first creator — publish a vertical video Reel and it will appear here full-screen.</p><button type="button" class="primary" id="emptyCreateReelBtn">🎬 Create Reel</button></div>`;
  if (reels.length && prevReelIndex > 0) {
    reelsBox.scrollTop = Math.min(prevReelIndex, Math.max(0, reelsBox.children.length - 1)) * reelsBox.clientHeight;
  }
  bindPostActions();
  bindReelActions();
  setupReelsPlayer();
  startReelsLiveSync();
  reelsFeedLoaded = true;
}
async function loadFeed(options = {}) {
  if (me) {
    $('sideName').textContent = me.name || 'HARIZA SOCIAL';
    $('sideUsername').textContent = '@' + (me.username || '');
    if (me.profilePicUrl) $('sideAvatar').innerHTML = `<span class="avatar-initial">${escapeHtml((me.name || 'H').trim().charAt(0).toUpperCase())}</span><img src="${escapeHtml(me.profilePicUrl)}" alt="" onerror="this.remove()" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;
    else $('sideAvatar').textContent = (me.name || 'H').trim().charAt(0).toUpperCase();
  }
  if (me && me.settings) {
    $('postAudience').value = me.settings.defaultPostAudience || 'public';
    if (me.settings.language) applyLanguage(me.settings.language);
    if (me.settings.theme) applyTheme(me.settings.theme);
  }
  const reelsVisible = !$('page-reels').classList.contains('hidden');
  if (options.cached && Date.now() - feedLoadedAt < 30000 &&
      (reelsVisible ? reelsFeedLoaded : homeFeedLoaded)) {
    if (reelsVisible) setupReelsPlayer();
    return;
  }
  if (!options.cached) { homeFeedLoaded = false; reelsFeedLoaded = false; }
  if (feedLoadPromise) return feedLoadPromise;
  feedLoadPromise = (async () => {
    try {
      // v123: jo page samne hai wohi pehle; doosra hissa baad mein.
      if (reelsVisible) {
        const [data, liveData] = await Promise.all([
          api('/api/posts?kind=reel&limit=30'),
          api('/api/live').catch(() => ({ lives: [] })),
        ]);
        renderReelsData((data.posts || []).filter(p => p.kind === 'reel' && p.mediaType === 'video' && p.mediaUrl), liveData.lives || []);
        feedLoadedAt = Date.now();
        setTimeout(async () => {
          if (!token || homeFeedLoaded) return;
          try {
            const home = await api('/api/posts?kind=post&limit=30');
            renderHomePosts((home.posts || []).filter(p => p.kind !== 'reel'));
            loadStatuses(); loadSavedPosts(); loadNotifications();
          } catch {}
        }, 1200);
      } else {
        loadStatuses(); loadSavedPosts(); loadNotifications();
        const data = await api('/api/posts?kind=post&limit=30');
        renderHomePosts((data.posts || []).filter(p => p.kind !== 'reel'));
        feedLoadedAt = Date.now();
        setTimeout(async () => {
          if (!token || reelsFeedLoaded) return;
          try {
            const [reelsData, liveData] = await Promise.all([
              api('/api/posts?kind=reel&limit=30'),
              api('/api/live').catch(() => ({ lives: [] })),
            ]);
            renderReelsData((reelsData.posts || []).filter(p => p.kind === 'reel' && p.mediaType === 'video' && p.mediaUrl), liveData.lives || []);
          } catch {}
        }, 1200);
      }
      maybeShowPermissions();
    } catch (err) { if (!me) leaveApp(); }
    finally { feedLoadPromise = null; }
  })();
  return feedLoadPromise;
}


// Phase A: Home Feed video autoplay (muted, one at a time)
let feedVideoObserver = null;
function setupFeedAutoplay() {
  const videos = document.querySelectorAll('#feed .feed-video');
  if (feedVideoObserver) feedVideoObserver.disconnect();
  if (!('IntersectionObserver' in window)) return;
  const ratios = new Map();
  feedVideoObserver = new IntersectionObserver((entries) => {
    entries.forEach(en => ratios.set(en.target, en.intersectionRatio));
    let best = null, bestRatio = 0.5;
    ratios.forEach((r, v) => { if (r > bestRatio) { bestRatio = r; best = v; } });
    videos.forEach(v => {
      if (v === best) { v.muted = v.dataset.userUnmuted ? false : true; v.play().catch(() => {}); }
      else if (!v.paused) v.pause();
    });
  }, { threshold: [0, 0.25, 0.5, 0.75, 1] });
  videos.forEach(v => feedVideoObserver.observe(v));
}
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-video-mute]');
  if (!btn) return;
  const video = btn.parentElement.querySelector('.feed-video');
  if (!video) return;
  video.muted = !video.muted;
  video.dataset.userUnmuted = video.muted ? '' : '1';
  btn.textContent = video.muted ? '🔇' : '🔊';
  if (!video.muted) video.play().catch(() => {});
});

// ---------- Phase B2: full-screen Reels player ----------
let reelSoundOn = false;
let reelsObserver = null;

function reelLiveCardHtml(live) {
  const host = live.host || {};
  const bg = host.coverUrl || host.profilePicUrl || '';
  return `<section class="reel-slide reel-live-slide" data-reel-slide data-live-card="${escapeHtml(live.id)}" role="button" tabindex="0" aria-label="${escapeHtml(t('tapToWatchLive'))}">
    ${bg ? `<img class="reel-live-bg" src="${escapeHtml(bg)}" alt="">` : '<div class="reel-live-bg reel-live-bg-empty">H</div>'}
    <div class="reel-live-shade"></div>
    <span class="reel-live-badge">🔴 LIVE</span>
    <div class="reel-live-center">
      <button type="button" class="reel-live-dp" data-user-profile="${escapeHtml(host.id || '')}" aria-label="Open creator profile">${avatarHtml(host)}</button>
      <strong>${escapeHtml(host.name || '')}${verifiedBadge(host)}</strong>
      <span>@${escapeHtml(host.username || '')} ${escapeHtml(t('liveInReels'))}</span>
      <h3>${escapeHtml(live.title || 'HARIZA LIVE')}</h3>
      <p>👁 <span data-live-card-viewers>${typeof formatCompactCount === 'function' ? formatCompactCount(live.viewers || 0) : (live.viewers || 0)}</span> ${escapeHtml(t('viewers'))} · ❤️ ${typeof formatCompactCount === 'function' ? formatCompactCount(live.hearts || 0) : (live.hearts || 0)}${live.audience === 'followers' ? ' · 🔒 ' + escapeHtml(t('followersOnly')) : ''}</p>
      <button type="button" class="reel-live-enter" data-enter-live="${escapeHtml(live.id)}">🔴 ${escapeHtml(t('tapToWatchLive'))}</button>
    </div>
  </section>`;
}
function buildReelsFeedHtml(reels, lives) {
  const parts = [];
  let liveIndex = 0;
  reels.forEach((reel, i) => {
    parts.push(reelHtml(reel, i));
    if ((i + 1) % 3 === 0 && liveIndex < lives.length) {
      parts.push(reelLiveCardHtml(lives[liveIndex++])); 
    }
  });
  while (liveIndex < lives.length) parts.push(reelLiveCardHtml(lives[liveIndex++]));
  return parts.join('');
}
let reelsLiveSyncTimer = null;
function startReelsLiveSync() {
  clearInterval(reelsLiveSyncTimer);
  reelsLiveSyncTimer = setInterval(syncReelsLiveCards, 15000);
}
async function syncReelsLiveCards() {
  const box = $('reelsFeed');
  if (!box || !token || $('page-reels').classList.contains('hidden')) return;
  let lives = [];
  try { lives = (await api('/api/live')).lives || []; } catch { return; }
  lives = lives.filter(l => l.active && l.hostId !== (me && me.id));
  const byId = {};
  lives.forEach(l => { byId[l.id] = l; });
  let changed = false;
  box.querySelectorAll('[data-live-card]').forEach(card => {
    const live = byId[card.dataset.liveCard];
    if (!live) { card.remove(); changed = true; return; } // Live khatam: card gayab
    const v = card.querySelector('[data-live-card-viewers]');
    if (v) v.textContent = formatCompactCount(live.viewers || 0);
    delete byId[live.id];
  });
  const fresh = Object.values(byId);
  if (fresh.length) {
    if (box.querySelector('.reels-empty')) { loadFeed(); return; }
    fresh.forEach(live => {
      const slides = box.querySelectorAll('[data-reel-slide]');
      const anchor = slides[Math.min(2, slides.length - 1)];
      const tpl = document.createElement('template');
      tpl.innerHTML = reelLiveCardHtml(live).trim();
      const card = tpl.content.firstElementChild;
      if (anchor && anchor.nextSibling) box.insertBefore(card, anchor.nextSibling);
      else box.appendChild(card);
    });
    changed = true;
  }
  if (changed) { bindReelActions(); setupReelsPlayer(); }
}
function enterLiveFromReels(liveId) {
  pauseAllReels();
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  ['home','explore','create','reels','album','edit','status-create','create-group','group','settings','notifications','chat','camera','live','wallet','profile','userprofile']
    .forEach(page => $('page-' + page).classList.toggle('hidden', page !== 'live'));
  if (typeof watchLive === 'function') watchLive(liveId);
}
function reelHtml(p, index = 0) {
  postDataById[p.id] = p;
  const comments = commentsHtml(p);
  const own = me && p.author.id === me.id;
  const audioInfo = (p.audioName || p.audioUrl)
    ? `<div class="reel-audio-info">🎵 ${escapeHtml(p.audioName || 'Original audio')}</div>` : '';
  const songAudio = p.audioUrl
    ? `<audio class="reel-song" src="${escapeHtml(p.audioUrl)}" loop preload="metadata"></audio>` : '';
  return `<section class="reel-slide" data-reel-slide data-post-id="${escapeHtml(p.id)}">
    <video class="reel-video" src="${escapeHtml(p.mediaUrl)}" loop muted playsinline preload="${index < 2 ? 'metadata' : 'none'}" aria-label="Reel video. Tap to pause or play. Double tap to like."></video>
    ${replyStickerHtml(p, true)}
    ${videoErrorOverlayHtml(p.id, own)}
    ${songAudio}
    <div class="reel-play-indicator" data-reel-play-indicator aria-hidden="true">▶</div>
    <button type="button" class="reel-mute-indicator" data-reel-mute aria-label="Turn sound on or off">${reelSoundOn ? '🔊' : '🔇'}</button>
    <div class="reel-shade"></div>
    <div class="reel-info">
      <div class="reel-creator">
        <button type="button" class="reel-creator-dp" data-user-profile="${escapeHtml(p.author.id)}" aria-label="Open creator profile">${avatarHtml(p.author)}</button>
        <div class="reel-creator-names">
          <button type="button" class="reel-creator-name" data-user-profile="${escapeHtml(p.author.id)}"><strong>${escapeHtml(p.author.name)}</strong>${verifiedBadge(p.author)}</button>
          <div class="reel-username">@${escapeHtml(p.author.username)}</div>
        </div>
        ${own ? '' : `<button type="button" class="follow-btn reel-follow-btn ${followBtnClass(p.author)}" data-reel-follow="${escapeHtml(p.author.id)}">${followBtnLabel(p.author)}</button>`}
      </div>
      ${p.title ? `<div class="reel-title">${mentionHtml(p.title,p.mentions)}</div>` : ''}
      ${p.caption ? `<p class="reel-caption">${mentionHtml(p.caption,p.mentions)}</p><button type="button" class="reel-caption-more" data-reel-caption-more="${escapeHtml(p.id)}" hidden aria-expanded="false">${escapeHtml(t('moreWord'))}</button>` : ''}
      ${(p.hashtags || []).length ? `<div class="hashtags">${p.hashtags.map(h => '#' + escapeHtml(h)).join(' ')}</div>` : ''}
      ${audioInfo}
    </div>
    <div class="reel-rail">
      <button type="button" class="reel-rail-dp" data-user-profile="${escapeHtml(p.author.id)}" aria-label="Open creator profile">${avatarHtml(p.author)}</button>
      <button type="button" class="reel-action" data-reel-like="${escapeHtml(p.id)}" aria-label="Like this Reel"><span class="reel-action-icon">${p.likedByMe ? '❤️' : '🤍'}</span><span class="reel-action-count" data-reel-like-count>${p.likes || 0}</span></button>
      <button type="button" class="reel-action" data-reel-comments="${escapeHtml(p.id)}" aria-label="Open comments"><span class="reel-action-icon">💬</span><span class="reel-action-count" data-reel-comment-count>${(p.comments || []).length}</span></button>
      <button type="button" class="reel-action" data-share-post="${escapeHtml(p.id)}" aria-label="Share this Reel"><span class="reel-action-icon">↗</span><span class="reel-action-count">${p.shares || 0}</span></button>
      <div class="reel-action reel-views" aria-label="Views"><span class="reel-action-icon">👁</span><span class="reel-action-count" data-views-for="${escapeHtml(p.id)}">${Number(p.views||0)}</span></div>
      <button type="button" class="reel-action" data-reel-save="${escapeHtml(p.id)}" aria-label="Save this Reel"><span class="reel-action-icon">${p.savedByMe ? '🔖' : '🏷️'}</span><span class="reel-action-count">${p.savedByMe ? 'Saved' : 'Save'}</span></button>
      ${p.audioUrl ? `<button type="button" class="reel-action" data-use-this-song="${escapeHtml(p.id)}" aria-label="Use this song in your Reel"><span class="reel-action-icon">🎵</span><span class="reel-action-count">Use Song</span></button>` : ''}
    </div>
    <div class="reel-comments hidden" id="reel-comments-${escapeHtml(p.id)}">
      <div class="reel-comments-head"><strong>Comments</strong>
        <button type="button" data-reel-comments-close="${escapeHtml(p.id)}" aria-label="Close comments">✕</button></div>
      <div class="reel-comments-list">${comments || '<p class="empty">No comments yet. Be the first to comment.</p>'}</div>
      <form class="comment-form" data-reel-comment-form="${escapeHtml(p.id)}">
        <div class="replying-bar hidden"><span class="replying-label">Replying to @user</span><button type="button" class="reply-cancel" aria-label="Cancel reply">×</button></div>
<div class="comment-attach-preview hidden"></div>
        <div class="comment-picker hidden"></div>
        <div class="comment-record hidden"><span class="record-dot" aria-hidden="true"></span><span class="record-time">0:00</span><span>Recording voice comment (max 60 seconds)</span><button type="button" class="secondary record-stop">Stop</button><button type="button" class="secondary record-cancel">Cancel</button></div>
        <div class="comment-error hidden" role="alert"></div>
        <div class="comment-toolbar" role="toolbar" aria-label="Comment options">
          <button type="button" data-comment-tool="emoji" title="Add emoji" aria-label="Add emoji">😊<span>Emoji</span></button>
          <button type="button" data-comment-tool="sticker" title="Send a sticker" aria-label="Send a sticker">🎁<span>Sticker</span></button>
          <button type="button" data-comment-tool="picture" title="Add a picture (up to 10 MB)" aria-label="Add a picture">🖼️<span>Picture</span></button>
          <button type="button" data-comment-tool="voice" title="Record a voice comment (up to 60 seconds)" aria-label="Record a voice comment">🎤<span>Voice</span></button>
          <input type="file" class="comment-file hidden" accept="image/jpeg,image/png,image/webp,image/gif" aria-label="Choose a picture">
        </div>
        <input type="text" placeholder="Write a comment..." maxlength="500">
        <button type="submit">Send</button>
      </form>
    </div>
    <div class="reel-progress"><span></span></div>
  </section>`;
}

function setReelSound(on) {
  reelSoundOn = on;
  document.querySelectorAll('.reel-video').forEach(v => { v.muted = !on; });
  document.querySelectorAll('[data-reel-mute]').forEach(b => { b.textContent = on ? '🔊' : '🔇'; });
  document.querySelectorAll('.reel-slide').forEach(slide => {
    const video = slide.querySelector('.reel-video');
    const song = slide.querySelector('.reel-song');
    if (song) {
      if (on && video && !video.paused) song.play().catch(() => {});
      else song.pause();
    }
  });
}

function pauseAllReels() {
  document.querySelectorAll('.reel-video, .reel-song').forEach(m => { if (!m.paused) m.pause(); });
}

function setupReelsPlayer() {
  const box = $('reelsFeed');
  if (!box) return;
  if (reelsObserver) reelsObserver.disconnect();
  const slides = box.querySelectorAll('[data-reel-slide]');
  slides.forEach(slide => {
    const video = slide.querySelector('.reel-video');
    const bar = slide.querySelector('.reel-progress span');
    if (video && bar && !video.dataset.progressBound) {
      video.dataset.progressBound = '1';
      video.addEventListener('timeupdate', () => {
        if (video.duration) bar.style.width = (video.currentTime / video.duration * 100) + '%';
      });
    }
  });
  if (!slides.length || !('IntersectionObserver' in window)) return;
  reelsObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      const video = entry.target.querySelector('.reel-video');
      const song = entry.target.querySelector('.reel-song');
      if (!video) {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.6) pauseAllReels();
        return;
      }
      if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
        video.muted = !reelSoundOn;
        if (video.preload === 'none') video.preload = 'auto';
        if (!video.dataset.userPaused) {
          video.play().catch(() => {});
          if (song && reelSoundOn) song.play().catch(() => {});
        }
      } else {
        if (!video.paused) video.pause();
        if (song && !song.paused) song.pause();
        // Scroll karke wapis aane par Reel dobara chalegi (TikTok jaisa)
        delete video.dataset.userPaused;
        const ind = entry.target.querySelector('[data-reel-play-indicator]');
        if (ind) ind.classList.remove('is-paused', 'flash');
      }
    });
  }, { root: box, threshold: [0, 0.6, 1] });
  slides.forEach(s => reelsObserver.observe(s));
  // v109: pehli nazar aane wali Reel foran chalao (observer ka intezar nahi),
  // sirf jab Reels page khula ho. Muted autoplay browser allow karta hai.
  const reelsPage = $('page-reels');
  if (reelsPage && !reelsPage.classList.contains('hidden') && box.clientHeight) {
    const activeSlide = slides[Math.min(slides.length - 1, Math.max(0, Math.round(box.scrollTop / box.clientHeight)))];
    const firstVideo = activeSlide && activeSlide.querySelector('.reel-video');
    if (firstVideo) { firstVideo.muted = !reelSoundOn; firstVideo.play().catch(() => {}); }
  }
}

// Double-tap / double-click like (TikTok style): big heart at tap point,
// like only (never unlike). Single tap pause/play after a short delay.
const reelTapState = new Map();
const reelLikeInFlight = new Set();

function showReelHeart(slide, clientX, clientY) {
  if (!slide) return;
  const rect = slide.getBoundingClientRect();
  const heart = document.createElement('div');
  heart.className = 'reel-heart-pop';
  heart.textContent = '❤️';
  heart.setAttribute('aria-hidden', 'true');
  const x = (typeof clientX === 'number' ? clientX - rect.left : rect.width / 2);
  const y = (typeof clientY === 'number' ? clientY - rect.top : rect.height / 2);
  heart.style.left = x + 'px';
  heart.style.top = y + 'px';
  slide.appendChild(heart);
  setTimeout(() => heart.remove(), 900);
}

async function likeReelFromDoubleTap(slide) {
  if (!slide) return;
  const postId = slide.dataset.postId;
  const post = postDataById[postId];
  if (!postId || (post && post.likedByMe)) return; // already liked: heart only
  if (reelLikeInFlight.has(postId)) return;
  reelLikeInFlight.add(postId);
  try {
    const result = await api('/api/posts/' + postId + '/like', { method: 'POST', body: {} });
    const updated = result.post || {};
    if (postDataById[postId]) {
      postDataById[postId].likedByMe = updated.likedByMe;
      postDataById[postId].likes = updated.likes;
    }
    const btn = slide.querySelector('[data-reel-like="' + postId + '"]');
    if (btn) {
      btn.querySelector('.reel-action-icon').textContent = updated.likedByMe ? '❤️' : '🤍';
      btn.querySelector('[data-reel-like-count]').textContent = updated.likes || 0;
      btn.classList.remove('reel-like-pulse');
      void btn.offsetWidth;
      btn.classList.add('reel-like-pulse');
    }
  } catch (err) { alert(err.message); }
  finally { reelLikeInFlight.delete(postId); }
}

// v128: TikTok jaisa single tap pause/play. Paused par beech mein ▶ nazar
// aata rehta hai; play par ⏸ thodi dair flash hota hai. Sound upar wale
// speaker button se on/off hota hai, double tap like waisa hi hai.
function toggleReelPlayPause(video) {
  const slide = video.closest('[data-reel-slide]');
  const song = slide && slide.querySelector('.reel-song');
  const ind = slide && slide.querySelector('[data-reel-play-indicator]');
  if (video.paused) {
    delete video.dataset.userPaused;
    video.muted = !reelSoundOn;
    video.play().catch(() => {});
    if (song && reelSoundOn) song.play().catch(() => {});
    if (ind) {
      ind.textContent = '⏸';
      ind.classList.remove('is-paused', 'flash');
      void ind.offsetWidth;
      ind.classList.add('flash');
    }
  } else {
    video.dataset.userPaused = '1';
    video.pause();
    if (song && !song.paused) song.pause();
    if (ind) {
      ind.textContent = '▶';
      ind.classList.remove('flash');
      ind.classList.add('is-paused');
    }
  }
}
function handleReelVideoTap(video, event) {
  const slide = video.closest('[data-reel-slide]');
  const key = slide ? slide.dataset.postId : 'reel';
  const now = Date.now();
  const prev = reelTapState.get(key);
  if (prev && now - prev.time <= 300) {
    clearTimeout(prev.timer);
    reelTapState.delete(key);
    showReelHeart(slide, event.clientX, event.clientY);
    likeReelFromDoubleTap(slide);
    return;
  }
  const timer = setTimeout(() => {
    reelTapState.delete(key);
    toggleReelPlayPause(video);
  }, 280);
  reelTapState.set(key, { time: now, timer });
}

// v108: Reel caption sirf 2 lines; lambi caption More par khulti hai.
function setupReelCaptionMore() {
  document.querySelectorAll('.reel-slide').forEach(slide => {
    const cap = slide.querySelector('.reel-caption');
    const btn = slide.querySelector('[data-reel-caption-more]');
    const info = slide.querySelector('.reel-info');
    if (!cap || !btn || !info) return;
    const check = () => {
      if (info.classList.contains('caption-open')) { btn.hidden = false; return; }
      btn.hidden = !(cap.scrollHeight > cap.clientHeight + 2);
    };
    requestAnimationFrame(check);
    btn.onclick = (e) => {
      e.stopPropagation();
      const open = info.classList.toggle('caption-open');
      btn.textContent = open ? t('lessWord') : t('moreWord');
      btn.setAttribute('aria-expanded', String(open));
      btn.hidden = false;
      if (!open) requestAnimationFrame(check);
    };
  });
}
let reelCaptionResizeBound = false;
if (!reelCaptionResizeBound) {
  reelCaptionResizeBound = true;
  window.addEventListener('resize', () => {
    const page = document.getElementById('page-reels');
    if (page && !page.classList.contains('hidden')) setupReelCaptionMore();
  });
}
function bindReelActions() {
  document.querySelectorAll('[data-enter-live]').forEach(btn => {
    btn.onclick = (e) => { e.stopPropagation(); enterLiveFromReels(btn.dataset.enterLive); };
  });
  document.querySelectorAll('[data-live-card]').forEach(card => {
    card.onclick = (e) => {
      if (e.target.closest('[data-user-profile]')) return;
      enterLiveFromReels(card.dataset.liveCard);
    };
    card.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); enterLiveFromReels(card.dataset.liveCard); }
    };
  });
  const emptyBtn = $('emptyCreateReelBtn');
  if (emptyBtn) emptyBtn.onclick = () => openComposer('', 'reel');
  document.querySelectorAll('[data-reel-like]').forEach(btn => {
    btn.onclick = async () => {
      try {
        const result = await api('/api/posts/' + btn.dataset.reelLike + '/like', { method: 'POST', body: {} });
        const post = result.post || {};
        btn.querySelector('.reel-action-icon').textContent = post.likedByMe ? '❤️' : '🤍';
        btn.querySelector('[data-reel-like-count]').textContent = post.likes || 0;
        if (postDataById[btn.dataset.reelLike]) {
          postDataById[btn.dataset.reelLike].likedByMe = post.likedByMe;
          postDataById[btn.dataset.reelLike].likes = post.likes;
        }
      } catch (err) { alert(err.message); }
    };
  });
  document.querySelectorAll('[data-reel-save]').forEach(btn => {
    btn.onclick = async () => {
      try {
        const result = await api('/api/posts/' + btn.dataset.reelSave + '/save', { method: 'POST', body: {} });
        btn.querySelector('.reel-action-icon').textContent = result.saved ? '🔖' : '🏷️';
        btn.querySelector('.reel-action-count').textContent = result.saved ? 'Saved' : 'Save';
        loadSavedPosts();
      } catch (err) { alert(err.message); }
    };
  });
  document.querySelectorAll('[data-reel-follow]').forEach(btn => {
    btn.onclick = async () => {
      try {
        const result = await api('/api/users/' + btn.dataset.reelFollow + '/follow', { method: 'POST', body: {} });
        const following = !!(result.user && result.user.followedByMe);
        document.querySelectorAll('[data-reel-follow="' + btn.dataset.reelFollow + '"]').forEach(b => {
          b.textContent = followBtnLabel(result.user); b.classList.toggle('following', !!(result.user && (result.user.followedByMe || result.user.followRequested)));
        });
      } catch (err) { alert(err.message); }
    };
  });
  document.querySelectorAll('[data-reel-comments]').forEach(btn => {
    btn.onclick = () => {
      const panel = $('reel-comments-' + btn.dataset.reelComments);
      if (panel) panel.classList.toggle('hidden');
    };
  });
  document.querySelectorAll('[data-reel-comments-close]').forEach(btn => {
    btn.onclick = () => {
      const panel = $('reel-comments-' + btn.dataset.reelCommentsClose);
      if (panel) panel.classList.add('hidden');
    };
  });
  document.querySelectorAll('[data-reel-comment-form]').forEach(form => {
    form.onsubmit = async (e) => { e.preventDefault(); await submitComment(form, form.dataset.reelCommentForm); };
  });
  document.querySelectorAll('[data-use-this-song]').forEach(btn => {
    btn.onclick = async () => {
      const post = postDataById[btn.dataset.useThisSong];
      if (!post || !post.audioUrl) return;
      try {
        const data = await api('/api/songs');
        const builtin = (data.songs || []).find(song =>
          String(song.postId).startsWith('builtin-') && song.audioUrl === post.audioUrl);
        if (builtin) {
          selectedLibrarySong = builtin;
        } else if (post.audioUrl.startsWith('/api/media/')) {
          // Uploaded song attached to this Reel: backend reuses the source
          // post's audioKey when libraryPostId is the Reel post id.
          selectedLibrarySong = {
            postId: post.id, title: post.audioName || 'Song',
            category: post.songCategory || 'General', albumName: post.albumName || '',
            audioUrl: post.audioUrl,
          };
        } else {
          throw new Error('This song cannot be reused yet.');
        }
        clearSelectedKind('audio');
        openComposer('', 'reel');
        renderMediaPreview();
        $('createMessage').textContent = 'Song selected: ' + selectedLibrarySong.title
          + '. Now select your video and publish your Reel.';
      } catch (err) { alert(err.message); }
    };
  });
  document.querySelectorAll('.reel-video').forEach(video => {
    video.onclick = (event) => handleReelVideoTap(video, event);
    video.ondblclick = (event) => event.preventDefault();
  });
  document.querySelectorAll('[data-reel-mute]').forEach(btn => {
    btn.onclick = () => setReelSound(!reelSoundOn);
  });
  setupReelCaptionMore();
}

// Keyboard navigation + pause reels when leaving the Reels page
document.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const page = $('page-reels');
  if (!page || page.classList.contains('hidden')) return;
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  const box = $('reelsFeed');
  if (!box || !box.clientHeight) return;
  e.preventDefault();
  const index = Math.round(box.scrollTop / box.clientHeight);
  const next = e.key === 'ArrowDown' ? index + 1 : index - 1;
  box.scrollTo({ top: Math.max(0, next) * box.clientHeight, behavior: 'smooth' });
});
document.addEventListener('click', (e) => {
  const nav = e.target.closest('.nav-btn, [data-side-page]');
  if (!nav) return;
  const target = nav.dataset.page || nav.dataset.sidePage;
  if (target !== 'reels') pauseAllReels();
});

function bindPostActions() {
  document.querySelectorAll('[data-post-follow]').forEach(btn=>{btn.onclick=async()=>{await api('/api/users/'+btn.dataset.postFollow+'/follow',{method:'POST',body:{}});loadFeed();loadProfilePosts();};});
  document.querySelectorAll('[data-like]').forEach(btn => {
    btn.onclick = async () => {
      await api('/api/posts/' + btn.dataset.like + '/like', { method: 'POST', body: {} });
      loadFeed();
    };
  });
  document.querySelectorAll('[data-comment-like]').forEach(btn => {
    btn.onclick = async () => { await api('/api/comments/' + btn.dataset.commentLike + '/like', { method:'POST', body:{} }); loadFeed(); };
  });
  document.querySelectorAll('[data-comment-delete]').forEach(btn => {
    btn.onclick = async () => { if (confirm('Delete this comment?')) { await api('/api/comments/' + btn.dataset.commentDelete, { method:'DELETE' }); loadFeed(); } };
  });
  document.querySelectorAll('[data-comment]').forEach(form => {
    form.onsubmit = async (e) => { e.preventDefault(); await submitComment(form, form.dataset.comment); };
  });
}

const selectedFiles = { image: null, video: null, audio: null };
let selectedLibrarySong = null;
let appSongsData = [];
const selectedUrls = { image: '', video: '', audio: '' };

function mediaKind(file) {
  if (!file) return '';
  if (file.type.startsWith('image/')) return 'image';
  if (file.type.startsWith('video/')) return 'video';
  if (file.type.startsWith('audio/')) return 'audio';
  return '';
}

function clearSelectedKind(kind) {
  selectedFiles[kind] = null;
  if (selectedUrls[kind]) URL.revokeObjectURL(selectedUrls[kind]);
  selectedUrls[kind] = '';
}
function clearSelectedMedia() {
  selectedLibrarySong = null;
  ['image', 'video', 'audio'].forEach(clearSelectedKind);
  $('postMedia').value = '';
  renderMediaPreview();
  $('uploadProgressWrap').classList.add('hidden');
  $('uploadProgressBar').style.width = '0';
}
function renderMediaPreview() {
  const parts = [];
  if (selectedFiles.image) {
    parts.push(`<img src="${selectedUrls.image}" alt="Selected picture">
      <div class="media-file-name">🖼️ ${escapeHtml(selectedFiles.image.name)}</div>`);
  }
  if (selectedFiles.video) {
    parts.push(`<video src="${selectedUrls.video}" controls playsinline></video>
      <div class="media-file-name">🎬 ${escapeHtml(selectedFiles.video.name)} · ${(selectedFiles.video.size / 1024 / 1024).toFixed(1)} MB</div>`);
  }
  if (selectedFiles.audio) {
    parts.push(`<div class="song-card"><div class="song-disc">🎵</div>
      <strong>${escapeHtml(selectedFiles.audio.name)}</strong>
      <audio src="${selectedUrls.audio}" controls></audio></div>`);
  }
  if (selectedLibrarySong) {
    parts.push(`<div class="song-card"><div class="song-disc">🎧</div>
      <strong>${escapeHtml(selectedLibrarySong.title)}</strong>
      <span class="muted">${escapeHtml(selectedLibrarySong.category)}${selectedLibrarySong.albumName ? ' · ' + escapeHtml(selectedLibrarySong.albumName) : ''}</span>
      <audio src="${escapeHtml(selectedLibrarySong.audioUrl)}" controls preload="metadata"></audio></div>`);
  }
  if ((selectedFiles.image || selectedFiles.video) && (selectedFiles.audio || selectedLibrarySong)) {
    parts.push('<p class="hint">Picture/Video ke saath poora song lagega.</p>');
  }
  if (parts.length) {
    parts.push('<button class="remove-media" type="button" id="removeMediaBtn">Remove selected</button>');
  }
  $('mediaPreview').innerHTML = parts.join('');
  $('mediaPreview').classList.toggle('hidden', !parts.length);
  const removeBtn = $('removeMediaBtn');
  if (removeBtn) removeBtn.onclick = clearSelectedMedia;
}

document.querySelectorAll('[data-media-kind]').forEach(btn => {
  btn.onclick = () => {
    const kind = btn.dataset.mediaKind;
    $('postMedia').accept = kind === 'image'
      ? 'image/jpeg,image/png,image/webp,image/gif'
      : kind === 'video'
        ? 'video/mp4,video/webm,video/quicktime'
        : 'audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4,audio/x-m4a,audio/aac';
    $('postMedia').click();
  };
});

$('postMedia').onchange = () => {
  const file = $('postMedia').files[0];
  $('postMedia').value = '';
  if (!file) return;
  const kind = mediaKind(file);
  const limits = { image: 25, video: 2048, audio: 100 };
  if (!kind || file.size > limits[kind] * 1024 * 1024) {
    $('createMessage').textContent = kind
      ? 'File bohat bari hai. ' + kind + ' ki limit ' + limits[kind] + ' MB hai.'
      : t('selectMediaOnly');
    return;
  }
  if (kind === 'video') {
    clearSelectedKind('image');
  } else if (kind === 'image') {
    clearSelectedKind('video');
  } else if (kind === 'audio') {
    selectedLibrarySong = null;
  }
  clearSelectedKind(kind);
  selectedFiles[kind] = file;
  selectedUrls[kind] = URL.createObjectURL(file);
  renderMediaPreview();
  $('createMessage').textContent = kind === 'image'
    ? t('pictureSelectedSong')
    : '';
};

function fileChunkBase64(file, start, end) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(new Error(t('fileReadFail')));
    reader.readAsDataURL(file.slice(start, end));
  });
}


// ---- Global upload status card (v86): visible on every page ----
let uploadUiState = { controller: null, retry: null, hideTimer: null, startedAt: 0, lastLoaded: 0, lastTime: 0, speed: 0 };
function formatBytes(n) {
  if (!n && n !== 0) return '';
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB';
  if (n < 1024 * 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + ' MB';
  return (n / 1024 / 1024 / 1024).toFixed(2) + ' GB';
}
function uploadUiEls() {
  return { wrap: $('globalUpload'), title: $('globalUploadTitle'), file: $('globalUploadFile'),
    pct: $('globalUploadPct'), bar: $('globalUploadBar'), detail: $('globalUploadDetail'),
    cancel: $('globalUploadCancel'), retry: $('globalUploadRetry'), close: $('globalUploadClose') };
}
function showUploadUi(label, fileName, loaded, total) {
  const e = uploadUiEls(); if (!e.wrap) return;
  clearTimeout(uploadUiState.hideTimer);
  const percent = total > 0 ? Math.min(100, Math.round(loaded / total * 100)) : 0;
  const now = Date.now();
  if (uploadUiState.lastTime && now > uploadUiState.lastTime && loaded >= uploadUiState.lastLoaded) {
    const inst = (loaded - uploadUiState.lastLoaded) / ((now - uploadUiState.lastTime) / 1000);
    if (inst > 0) uploadUiState.speed = uploadUiState.speed ? uploadUiState.speed * 0.6 + inst * 0.4 : inst;
  }
  uploadUiState.lastLoaded = loaded; uploadUiState.lastTime = now;
  e.wrap.classList.remove('hidden', 'upload-error', 'upload-done');
  e.title.textContent = '⬆️ ' + t('uploadingWord') + ' ' + label;
  e.file.textContent = fileName || '';
  e.pct.textContent = percent + '%';
  e.bar.style.width = percent + '%';
  let detail = formatBytes(loaded) + ' / ' + formatBytes(total);
  if (uploadUiState.speed > 0 && loaded < total) {
    detail += ' · ' + formatBytes(Math.round(uploadUiState.speed)) + '/s';
    const secs = Math.ceil((total - loaded) / uploadUiState.speed);
    detail += ' · ' + (secs >= 60 ? Math.ceil(secs / 60) + ' min left' : secs + ' sec left');
  }
  detail += ' · ' + t('doNotClose');
  e.detail.textContent = detail;
  e.cancel.classList.remove('hidden'); e.cancel.textContent = t('cancelWord');
  e.retry.classList.add('hidden'); e.close.classList.add('hidden');
}
function uploadUiDone(label) {
  const e = uploadUiEls(); if (!e.wrap) return;
  e.wrap.classList.remove('hidden', 'upload-error'); e.wrap.classList.add('upload-done');
  e.title.textContent = '✅ ' + t('uploadDone');
  e.file.textContent = label || ''; e.pct.textContent = '100%'; e.bar.style.width = '100%';
  e.detail.textContent = '';
  e.cancel.classList.add('hidden'); e.retry.classList.add('hidden'); e.close.classList.remove('hidden');
  clearTimeout(uploadUiState.hideTimer);
  uploadUiState.hideTimer = setTimeout(() => e.wrap.classList.add('hidden'), 4000);
}
function uploadUiError(label, message, retryFn) {
  const e = uploadUiEls(); if (!e.wrap) return;
  clearTimeout(uploadUiState.hideTimer);
  const cancelled = /cancel|abort/i.test(message || '');
  e.wrap.classList.remove('hidden', 'upload-done'); e.wrap.classList.add('upload-error');
  e.title.textContent = cancelled ? '⏹ ' + t('uploadCancelled') : '⚠️ ' + t('uploadFailed');
  e.file.textContent = label || '';
  e.detail.textContent = cancelled ? '' : (message || '');
  e.cancel.classList.add('hidden');
  uploadUiState.retry = retryFn || null;
  e.retry.classList.toggle('hidden', !retryFn); e.retry.textContent = t('retryWord');
  e.close.classList.remove('hidden');
}
function setUploadRetry(fn) { uploadUiState.pendingRetry = fn; }
document.addEventListener('DOMContentLoaded', () => {
  const e = uploadUiEls(); if (!e.wrap) return;
  e.cancel.onclick = () => { if (uploadUiState.controller) uploadUiState.controller.abort(); };
  e.retry.onclick = () => { const fn = uploadUiState.retry; e.wrap.classList.add('hidden'); if (fn) fn(); };
  e.close.onclick = () => e.wrap.classList.add('hidden');
});

async function uploadOneMedia(file, label, progress) {
  const type = mediaKind(file);
  const extByMime = {
    'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
    'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov',
    'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav',
    'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac',
  };
  const ext = extByMime[file.type];
  if (!type || !ext) throw new Error(label + ': sirf picture, video ya song file allowed hai.');
  const total = progress.total > 1 ? progress.total : file.size;
  const showProgress = (loaded) => {
    const percent = Math.min(100, Math.round(((progress.before + loaded) / total) * 100));
    const wrap = $('uploadProgressWrap');
    if (wrap) { wrap.classList.remove('hidden'); $('uploadProgressBar').style.width = percent + '%'; }
    showUploadUi(label, file.name, progress.before + loaded, total);
  };
  uploadUiState.startedAt = Date.now(); uploadUiState.lastLoaded = 0; uploadUiState.lastTime = 0; uploadUiState.speed = 0;
  uploadUiState.controller = new AbortController();
  showProgress(0);
  try {
    const media = await directUploadMedia(file, type,
      loaded => showProgress(loaded), uploadUiState.controller.signal);
    showProgress(file.size);
    progress.before += file.size;
    if (progress.before >= total) uploadUiDone(label);
    return media;
  } catch (err) {
    const cancelled = uploadUiState.controller && uploadUiState.controller.signal.aborted;
    const msg = cancelled ? 'Upload cancelled.' : label + ' upload failed: ' + err.message + '. Check your internet and tap Retry.';
    uploadUiError(label, msg, uploadUiState.pendingRetry || null);
    throw new Error(msg);
  } finally {
    uploadUiState.controller = null;
  }
}

async function uploadSelectedMedia() {
  const jobs = [];
  if (selectedFiles.video) jobs.push({ file: selectedFiles.video, label: 'Video', slot: 'media' });
  if (selectedFiles.image) jobs.push({ file: selectedFiles.image, label: 'Picture', slot: 'media' });
  if (selectedFiles.audio) jobs.push({
    file: selectedFiles.audio,
    label: 'Song',
    slot: (selectedFiles.image || selectedFiles.video) ? 'audioMedia' : 'media',
  });
  if (!jobs.length && selectedLibrarySong) {
    throw new Error(t('selectPicVideoWithSong'));
  }
  if (!jobs.length) return { media: null, audioMedia: null };
  const progress = { before: 0, total: jobs.reduce((sum, job) => sum + job.file.size, 0) };
  const result = { media: null, audioMedia: null };
  for (const job of jobs) {
    result[job.slot] = await uploadOneMedia(job.file, job.label, progress);
  }
  if (selectedLibrarySong) result.audioMedia = { libraryPostId: selectedLibrarySong.postId };
  return result;
}


function renderAppSongs() {
  const q = $('appSongSearch').value.trim().toLowerCase();
  const category = $('appSongCategory').value;
  const songs = appSongsData.filter(song =>
    (!category || song.category === category) &&
    (!q || [song.title, song.albumName, song.category, song.author.name, song.author.username]
      .join(' ').toLowerCase().includes(q))
  );
  $('appSongList').innerHTML = songs.length
    ? songs.map(song => `<div class="card album-song">
        ${song.pictureUrl ? `<img src="${escapeHtml(song.pictureUrl)}" alt="">` : '<div class="avatar">🎵</div>'}
        <div class="grow">
          <strong>${escapeHtml(song.title)}</strong>
          <div class="muted">${escapeHtml(song.category)}${song.albumName ? ' · ' + escapeHtml(song.albumName) : ''} · @${escapeHtml(song.author.username)}</div>
          <audio src="${escapeHtml(song.audioUrl)}" controls preload="metadata"></audio>
          <button class="primary" type="button" data-use-song="${escapeHtml(song.postId)}">Use this song</button>
        </div>
      </div>`).join('')
    : '<p class="empty">' + escapeHtml(t('noSongCategory')) + '</p>';
  document.querySelectorAll('[data-use-song]').forEach(btn => {
    btn.onclick = () => {
      selectedLibrarySong = appSongsData.find(song => song.postId === btn.dataset.useSong);
      clearSelectedKind('audio');
      $('appSongPicker').classList.add('hidden');
      renderMediaPreview();
      $('createMessage').textContent = t('appSongSelected');
    };
  });
}
if ($('appSongBtn')) $('appSongBtn').onclick = async () => {
  $('appSongPicker').classList.toggle('hidden');
  if ($('appSongPicker').classList.contains('hidden')) return;
  $('appSongList').innerHTML = '<p class="empty">Songs load ho rahe hain...</p>';
  try {
    const data = await api('/api/songs');
    appSongsData = data.songs;
    renderAppSongs();
  } catch (err) {
    $('appSongList').innerHTML = `<p class="empty">${escapeHtml(err.message)}</p>`;
  }
};
if ($('appSongSearch')) $('appSongSearch').oninput = renderAppSongs;
if ($('appSongCategory')) $('appSongCategory').onchange = renderAppSongs;


// Phase B2 composer: Normal Post / Reel selection
let selectedPostKind = 'post';
function setPostKind(kind) {
  selectedPostKind = kind === 'reel' ? 'reel' : 'post';
  document.querySelectorAll('[data-post-kind]').forEach(btn => {
    const active = btn.dataset.postKind === selectedPostKind;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  const hint = $('postKindHint');
  if (hint) hint.textContent = selectedPostKind === 'reel'
    ? 'Reel must have a video. It will appear full-screen in the Reels tab.'
    : 'Normal Post will appear in the Home Feed.';
  const submitBtn = document.querySelector('#createForm button[type="submit"]');
  if (submitBtn) submitBtn.textContent = selectedPostKind === 'reel' ? 'Publish Reel' : 'Publish Post';
}
document.querySelectorAll('[data-post-kind]').forEach(btn => {
  btn.onclick = () => setPostKind(btn.dataset.postKind);
});

// Phase A composer: preview, edit-back, local draft
function composerDraft() {
  return { title: $('postTitle').value, caption: $('postCaption').value,
    hashtags: $('postHashtags').value, location: $('postLocation').value,
    album: $('postAlbum').value, audience: $('postAudience').value,
    groupId: $('postGroupSelect').value, songCategory: $('postSongCategory').value, kind: selectedPostKind };
}
if ($('saveDraftBtn')) $('saveDraftBtn').onclick = () => {
  localStorage.setItem('hariza-post-draft', JSON.stringify(composerDraft()));
  $('createMessage').textContent = t('draftSaved');
};
if ($('loadDraftBtn')) $('loadDraftBtn').onclick = () => {
  try {
    const d = JSON.parse(localStorage.getItem('hariza-post-draft') || 'null');
    if (!d) { $('createMessage').textContent = t('noDraft'); return; }
    $('postTitle').value = d.title || ''; $('postCaption').value = d.caption || '';
    $('postHashtags').value = d.hashtags || ''; $('postLocation').value = d.location || '';
    $('postAlbum').value = d.album || ''; $('postAudience').value = d.audience || 'public';
    $('postGroupSelect').value = d.groupId || ''; $('postSongCategory').value = d.songCategory || 'General';
    setPostKind(d.kind === 'reel' ? 'reel' : 'post');
    $('createMessage').textContent = t('draftLoaded');
  } catch { $('createMessage').textContent = t('draftLoadFail'); }
};
if ($('previewPostBtn')) $('previewPostBtn').onclick = () => {
  const d = composerDraft();
  const tags = [...new Set((d.hashtags + ' ' + ((d.caption.match(/#[\p{L}\p{N}_]+/gu) || []).join(' '))).split(/\s+/).map(x => x.replace(/^#/, '')).filter(Boolean))];
  const aud = { public: '🌍 Public', followers: '👥 Followers', only_me: '🔒 Only Me' }[d.audience] || d.audience;
  $('postPreviewBox').innerHTML = '<h3>' + (selectedPostKind === 'reel' ? 'Reel Preview' : 'Post Preview') + '</h3>'
    + (d.title ? '<strong>' + escapeHtml(d.title) + '</strong>' : '')
    + '<p>' + escapeHtml(d.caption || '(sirf media post)') + '</p>'
    + (tags.length ? '<p>' + tags.map(x => '#' + escapeHtml(x)).join(' ') + '</p>' : '')
    + (d.location ? '<p>📍 ' + escapeHtml(d.location) + '</p>' : '')
    + '<p>' + aud + '</p>'
    + '<button type="button" id="editPreviewBtn">✏️ Edit</button>';
  $('postPreviewBox').classList.remove('hidden');
  $('editPreviewBtn').onclick = () => { $('postPreviewBox').classList.add('hidden'); $('postCaption').focus(); };
};


// Phase A Home Feed top composer
function renderHomeComposer() {
  const el = $('homeComposerAvatar');
  if (el) el.innerHTML = avatarHtml(me);
}
function openComposer(mediaKind, postKind) {
  setPostKind(postKind === 'reel' ? 'reel' : 'post');
  document.querySelector('[data-page="create"]').click();
  if (mediaKind) {
    const btn = document.querySelector('[data-media-kind="' + mediaKind + '"]');
    if (btn) btn.click();
  }
  const box = $('postCaption');
  if (box) box.focus();
}
if ($('homeComposerBox')) $('homeComposerBox').onclick = () => openComposer('');
document.querySelectorAll('[data-home-media]').forEach(btn => {
  btn.onclick = () => openComposer(btn.dataset.homeMedia);
});
if ($('homeComposerCamera')) $('homeComposerCamera').onclick = () => {
  document.querySelector('[data-page="create"]').click();
  const cam = $('cameraBtn');
  if (cam) cam.click();
};

$('createForm').onsubmit = async (e) => {
  e.preventDefault();
  const submitBtn = e.target.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  setUploadRetry(() => $('createForm').requestSubmit());
  try {
    if (pendingVideoReply && !selectedFiles.video) {
      throw new Error(t('videoReplyNeedVideo'));
    }
    if (selectedPostKind === 'reel' && !selectedFiles.video) {
      throw new Error('A Reel must have a video. Please select a video, or switch to Normal Post.');
    }
    const uploaded = await uploadSelectedMedia();
    $('createMessage').textContent = t('publishingWord');
    await api('/api/posts', { method: 'POST', body: {
      title: $('postTitle').value, caption: $('postCaption').value,
      hashtags: [...new Set(($('postHashtags').value + ' ' + (($('postCaption').value.match(/#[\p{L}\p{N}_]+/gu) || []).join(' '))).split(/\s+/).map(x => x.replace(/^#/, '')).filter(Boolean))].join(' '), location: $('postLocation').value,
      media: uploaded.media, audioMedia: uploaded.audioMedia, albumName: $('postAlbum').value, songCategory: $('postSongCategory').value, audience: $('postAudience').value, groupId: $('postGroupSelect').value, kind: pendingVideoReply ? 'reel' : selectedPostKind, replyToCommentId: pendingVideoReply ? pendingVideoReply.commentId : '',
    }});
    e.target.reset();
    localStorage.removeItem('hariza-post-draft');
    $('postPreviewBox').classList.add('hidden');
    clearSelectedMedia();
    const wasReel = selectedPostKind === 'reel' || !!pendingVideoReply;
    const wasVideoReply = !!pendingVideoReply;
    pendingVideoReply = null; showVideoReplyBanner();
    setPostKind('post');
    $('createMessage').textContent = wasVideoReply ? t('videoReplyPublished') : wasReel ? 'Reel published.' : 'Post published.';
    document.querySelector('[data-page="' + (wasReel ? 'reels' : 'home') + '"]').click();
  } catch (err) {
    $('createMessage').textContent = err.message;
  } finally {
    submitBtn.disabled = false;
  }
};


let editingPostId = '';
async function openEditPost(postId) {
  const p = postDataById[postId];
  if (!p) return;
  editingPostId = postId;
  $('editTitle').value = p.title || '';
  $('editCaption').value = p.caption || '';
  $('editHashtags').value = (p.hashtags || []).map(x => '#' + x).join(' ');
  $('editLocation').value = p.location || '';
  $('editAlbum').value = p.albumName || '';
  $('editSongCategory').value = p.songCategory || 'General';
  $('editMessage').textContent = '';
  $('editSongSelect').innerHTML = '<option value="">Keep current song</option><option value="__remove__">Remove song</option>';
  try {
    const data = await api('/api/songs');
    $('editSongSelect').innerHTML += data.songs.map(song =>
      `<option value="${escapeHtml(song.postId)}">${escapeHtml(song.title)} · ${escapeHtml(song.category)}</option>`).join('');
  } catch {}
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  ['home', 'explore', 'create', 'reels', 'album', 'edit', 'status-create', 'create-group', 'group', 'settings', 'notifications', 'chat', 'camera', 'live', 'wallet', 'profile', 'userprofile'].forEach(page => {
    $('page-' + page).classList.toggle('hidden', page !== 'edit');
  });
}
document.addEventListener('click', async (event) => {
  const editBtn = event.target.closest('[data-edit-post]');
  if (editBtn) { openEditPost(editBtn.dataset.editPost); return; }
  const saveBtn = event.target.closest('[data-save-post]');
  if (saveBtn) {
    try {
      const result = await api('/api/posts/' + saveBtn.dataset.savePost + '/save', { method: 'POST', body: {} });
      saveBtn.textContent = result.saved ? '🔖 Saved' : '🔖 Save';
      loadSavedPosts();
    } catch (err) { alert(err.message); }
    return;
  }
  const shareBtn = event.target.closest('[data-share-post]');
  if (shareBtn) {
    const url = location.origin + '/#post-' + shareBtn.dataset.sharePost;
    try {
      if (navigator.share) await navigator.share({ title: 'HARIZA SOCIAL', url });
      else { await navigator.clipboard.writeText(url); alert('Post link copy ho gaya.'); }
    } catch {}
    return;
  }
  const reportBtn = event.target.closest('[data-report-post]');
  if (reportBtn) {
    if (!confirm(t('reportPostConfirm'))) return;
    try {
      const result = await api('/api/posts/' + reportBtn.dataset.reportPost + '/report', { method: 'POST', body: { reason: 'Reported from app' } });
      alert(result.message);
    } catch (err) { alert(err.message); }
    return;
  }
  const reportCommentBtn = event.target.closest('[data-report-comment]');
  if (reportCommentBtn) {
    if (!confirm('Report this comment?')) return;
    try {
      const result = await api('/api/comments/' + reportCommentBtn.dataset.reportComment + '/report', { method: 'POST', body: { reason: 'Reported from app' } });
      alert(result.message);
    } catch (err) { alert(err.message); }
    return;
  }
  const deleteBtn = event.target.closest('[data-delete-post]');
  if (deleteBtn) {
    if (!confirm(t('deletePostConfirm'))) return;
    try {
      await api('/api/posts/' + encodeURIComponent(deleteBtn.dataset.deletePost), { method: 'DELETE' });
      await loadFeed();
      await loadExplore();
      alert('Post delete ho gayi.');
    } catch (err) { alert(err.message); }
  }
});
$('editCancelBtn').onclick = () => document.querySelector('[data-page="home"]').click();
$('editForm').onsubmit = async (e) => {
  e.preventDefault();
  const songValue = $('editSongSelect').value;
  try {
    await api('/api/posts/' + encodeURIComponent(editingPostId), { method: 'PATCH', body: {
      title: $('editTitle').value, caption: $('editCaption').value,
      hashtags: $('editHashtags').value, location: $('editLocation').value,
      albumName: $('editAlbum').value, songCategory: $('editSongCategory').value,
      removeAudio: songValue === '__remove__',
      audioLibraryPostId: songValue && songValue !== '__remove__' ? songValue : '',
    }});
    await loadFeed();
    document.querySelector('[data-page="home"]').click();
  } catch (err) { $('editMessage').textContent = err.message; }
};


// ---------- Status / Stories (24 hours) ----------
let statusesData = [];
let statusGroups = [];
let currentStatusGroup = 0;
let currentStatusIndex = 0;
let selectedStatusFile = null;
let selectedStatusUrl = '';
let editingStatusId = '';
let statusTextX = 50;
let statusTextY = 50;

// Gol status bubble ke andar asal status ka halka preview:
// video hai to video ka frame + ▶, tasveer hai to tasveer,
// sirf text hai to wohi text apne rang/font ke saath gradient par.
function statusBubblePreview(latest, group) {
  const initial = escapeHtml((group.author.name || 'H')[0].toUpperCase());
  const caption = latest.text && latest.mediaType
    ? `<div class="status-preview-caption">${escapeHtml(latest.text)}</div>` : '';
  if (latest.mediaType === 'image' && latest.mediaUrl) {
    return `<div class="status-preview"><div class="status-initial">${initial}</div>` +
      `<img class="status-preview-media" src="${escapeHtml(latest.mediaUrl)}" alt="">${caption}</div>`;
  }
  if (latest.mediaType === 'video' && latest.mediaUrl) {
    return `<div class="status-preview"><div class="status-initial">${initial}</div>` +
      `<video class="status-preview-media" src="${escapeHtml(latest.mediaUrl)}#t=0.1" muted playsinline preload="metadata"></video>` +
      `<div class="status-preview-play">▶</div>${caption}</div>`;
  }
  if (latest.text) {
    return `<div class="status-preview status-preview-textbg"${latest.bgColor ? ` style="background:${escapeHtml(latest.bgColor)}"` : ''}>` +
      `<div class="status-preview-text" style="font-family:${escapeHtml(latest.textFont || 'Arial')};color:${escapeHtml(latest.textColor || '#ffffff')};font-weight:${latest.textBold === false ? 400 : 800}">${escapeHtml(latest.text)}</div></div>`;
  }
  return `<div class="status-initial">${initial}</div>`;
}

async function loadStatuses() {
  if (!me) return;
  try {
    const data = await api('/api/statuses');
    statusesData = data.statuses;
    const groups = new Map();
    statusesData.forEach(status => {
      if (!groups.has(status.author.id)) groups.set(status.author.id, { author: status.author, statuses: [] });
      groups.get(status.author.id).statuses.push(status);
    });
    statusGroups = [...groups.values()].sort((a, b) =>
      (a.author.id === me.id ? -1 : b.author.id === me.id ? 1 : 0));
    $('statusRow').innerHTML = `
      <button class="status-bubble" type="button" id="addStatusBtn">
        <div class="status-ring"><div class="status-initial">+</div></div>
        <span>Your Status</span>
      </button>` + statusGroups.map((group, index) => {
        const latest = group.statuses[group.statuses.length - 1];
        const seen = group.statuses.every(x => x.seenByMe || x.author.id === me.id);
        return `<button class="status-bubble" type="button" data-status-group="${index}">
          <div class="status-ring ${seen ? 'seen' : ''}">${statusBubblePreview(latest, group)}</div>
          <span>${group.author.id === me.id ? 'My Status' : escapeHtml(group.author.name)}</span>
        </button>`;
      }).join('');
    // Preview media load fail ho to hata dein, peeche naam ka harf nazar aaye.
    document.querySelectorAll('#statusRow .status-preview-media').forEach(el => {
      el.addEventListener('error', () => el.remove(), true);
      if (el.tagName === 'VIDEO') {
        el.addEventListener('loadeddata', () => { try { el.currentTime = 0.1; } catch {} });
      }
    });
    $('addStatusBtn').onclick = openStatusCreate;
    document.querySelectorAll('[data-status-group]').forEach(btn => {
      btn.onclick = () => openStatusViewer(Number(btn.dataset.statusGroup), 0);
    });
  } catch {}
}
function showOnlyPage(page) {
  document.body.classList.toggle('profile-focus', page === 'profile' || page === 'userprofile');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  ['home', 'explore', 'create', 'reels', 'album', 'edit', 'status-create', 'create-group', 'group', 'settings', 'notifications', 'chat', 'camera', 'live', 'wallet', 'profile', 'userprofile'].forEach(name => {
    $('page-' + name).classList.toggle('hidden', name !== page);
  });
}
let statusStyleState = { bold: true, shadow: false, outline: false };
function syncStatusStyleButtons() {
  document.querySelectorAll('[data-status-style]').forEach(btn => {
    const key = btn.dataset.statusStyle;
    const on = key === 'noBorder' ? !$('statusTextBg').checked : !!statusStyleState[key];
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}
function statusOverlayCss(s) {
  const noBox = s.textBg === false;
  const shadow = s.textShadow ? '2px 2px 6px rgba(0,0,0,.85), 0 0 14px rgba(0,0,0,.55)' : 'none';
  const stroke = s.textOutline ? '1.5px rgba(0,0,0,.9)' : '0px transparent';
  return `font-weight:${s.textBold === false ? 400 : 800};background:${noBox ? 'transparent' : 'rgba(0,0,0,.45)'};padding:${noBox ? '0' : '8px 14px'};border-radius:${noBox ? '0' : '12px'};text-shadow:${shadow};-webkit-text-stroke:${stroke}`;
}
let statusBgColor = '';
function syncStatusBgSwatches() {
  document.querySelectorAll('[data-status-bg]').forEach(btn =>
    btn.classList.toggle('active', (btn.dataset.statusBg || '') === statusBgColor));
}
function renderStatusOverlay() {
  const overlay = $('statusTextOverlay');
  const text = $('statusText').value;
  const hasMedia = !!$('statusPreview').querySelector('img,video');
  overlay.textContent = text || t('statusYourText');
  overlay.style.left = statusTextX + '%';
  overlay.style.top = statusTextY + '%';
  overlay.style.fontFamily = $('statusFont').value;
  overlay.style.color = $('statusColour').value;
  overlay.style.fontSize = $('statusTextSize').value + 'px';
  const noBox = !$('statusTextBg').checked;
  overlay.style.background = noBox ? 'transparent' : 'rgba(0,0,0,.45)';
  overlay.style.padding = noBox ? '0' : '8px 14px';
  overlay.style.borderRadius = noBox ? '0' : '12px';
  overlay.style.fontWeight = statusStyleState.bold ? '800' : '400';
  overlay.style.textShadow = statusStyleState.shadow ? '2px 2px 6px rgba(0,0,0,.85), 0 0 14px rgba(0,0,0,.55)' : 'none';
  overlay.style.webkitTextStroke = statusStyleState.outline ? '1.5px rgba(0,0,0,.9)' : '0px transparent';
  syncStatusStyleButtons();
  // Khaali text par bhi halka "Your text" ishara preview mein dikhe, taake
  // saaf pata chale likha hua text status par kahan aayega. Asal text
  // likhte hi wahi text preview par aa jata hai.
  overlay.style.display = 'block';
  overlay.style.opacity = text ? '1' : '.55';
  // v105: chuna hua background colour preview par foran; '' = purana gradient (CSS).
  $('statusPreview').style.background = statusBgColor || '';
  syncStatusBgSwatches();
  const emptyHint = $('statusEditorEmpty');
  if (emptyHint) emptyHint.style.display = (text || hasMedia) ? 'none' : 'block';
}
async function loadStatusSongs(selected = '') {
  $('statusSongSelect').innerHTML = '<option value="">No song</option>';
  try {
    const data = await api('/api/songs');
    $('statusSongSelect').innerHTML += data.songs.map(song =>
      `<option value="${escapeHtml(song.postId)}">${escapeHtml(song.title)} · ${escapeHtml(song.category)}</option>`).join('');
    if (selected) {
      const match = data.songs.find(song => song.audioUrl === selected);
      if (match) $('statusSongSelect').value = match.postId;
    }
  } catch {}
}
function openStatusCreate() {
  $('statusAudience').value = (me && me.settings && me.settings.defaultStatusAudience) || 'public';
  editingStatusId = '';
  selectedStatusFile = null;
  if (selectedStatusUrl) URL.revokeObjectURL(selectedStatusUrl);
  selectedStatusUrl = '';
  $('statusPreview').querySelectorAll('img,video').forEach(el => el.remove());
  $('statusText').value = '';
  $('statusFont').value = 'Arial';
  $('statusColour').value = '#ffffff';
  $('statusTextSize').value = 32;
  $('statusTextBg').checked = true;
  statusBgColor = ''; $('statusBgColour').value = '#5b2a86';
  statusStyleState = { bold: true, shadow: false, outline: false };
  statusTextX = 50; statusTextY = 50;
  $('statusMessage').textContent = '';
  document.querySelector('#statusForm button[type="submit"]').textContent = 'Add Status';
  renderStatusOverlay();
  loadStatusSongs();
  showOnlyPage('status-create');
}
async function openStatusEdit(status) {
  editingStatusId = status.id;
  selectedStatusFile = null;
  $('statusPreview').querySelectorAll('img,video').forEach(el => el.remove());
  if (status.mediaType === 'image') {
    $('statusPreview').insertAdjacentHTML('afterbegin', `<img src="${escapeHtml(status.mediaUrl)}" alt="">`);
  } else if (status.mediaType === 'video') {
    $('statusPreview').insertAdjacentHTML('afterbegin', `<video src="${escapeHtml(status.mediaUrl)}" controls playsinline></video>`);
  }
  $('statusText').value = status.text || '';
  $('statusFont').value = status.textFont || 'Arial';
  $('statusColour').value = status.textColor || '#ffffff';
  $('statusTextSize').value = status.textSize || 32;
  $('statusTextBg').checked = status.textBg !== false;
  statusBgColor = status.bgColor || '';
  if (statusBgColor) $('statusBgColour').value = statusBgColor;
  statusStyleState = { bold: status.textBold !== false, shadow: !!status.textShadow, outline: !!status.textOutline };
  statusTextX = status.textX ?? 50;
  statusTextY = status.textY ?? 50;
  $('statusMessage').textContent = '';
  document.querySelector('#statusForm button[type="submit"]').textContent = 'Save Status';
  renderStatusOverlay();
  $('statusAudience').value = status.audience || 'public';
  await loadStatusSongs(status.audioUrl || '');
  $('statusViewer').classList.add('hidden');
  showOnlyPage('status-create');
}
// ✍️ Text: sirf text wala status — picture/video hata kar likhne ki jagah
// par le jata hai, text preview mein saath saath nazar aata hai.
$('statusTextBtn').onclick = () => {
  selectedStatusFile = null;
  if (selectedStatusUrl) URL.revokeObjectURL(selectedStatusUrl);
  selectedStatusUrl = '';
  $('statusPreview').querySelectorAll('img,video').forEach(el => el.remove());
  renderStatusOverlay();
  $('statusText').scrollIntoView({ behavior: 'smooth', block: 'center' });
  $('statusText').focus();
};
$('statusPictureBtn').onclick = () => { $('statusMedia').accept = 'image/jpeg,image/png,image/webp,image/gif'; $('statusMedia').click(); };
$('statusVideoBtn').onclick = () => { $('statusMedia').accept = 'video/mp4,video/webm,video/quicktime'; $('statusMedia').click(); };
$('statusMedia').onchange = () => {
  const file = $('statusMedia').files[0];
  $('statusMedia').value = '';
  if (!file) return;
  selectedStatusFile = file;
  if (selectedStatusUrl) URL.revokeObjectURL(selectedStatusUrl);
  selectedStatusUrl = URL.createObjectURL(file);
  $('statusPreview').querySelectorAll('img,video').forEach(el => el.remove());
  $('statusPreview').insertAdjacentHTML('afterbegin', file.type.startsWith('video/')
    ? `<video src="${selectedStatusUrl}" controls playsinline></video>`
    : `<img src="${selectedStatusUrl}" alt="Status picture">`);
  renderStatusOverlay();
};
['statusText','statusFont','statusColour','statusTextSize','statusTextBg'].forEach(id => {
  $(id).addEventListener('input', renderStatusOverlay);
  $(id).addEventListener('change', renderStatusOverlay);
});
document.querySelectorAll('[data-status-colour]').forEach(btn => {
  btn.onclick = () => { $('statusColour').value = btn.dataset.statusColour; renderStatusOverlay(); };
});
document.querySelectorAll('[data-status-bg]').forEach(btn => {
  btn.onclick = () => {
    statusBgColor = btn.dataset.statusBg || '';
    if (statusBgColor) $('statusBgColour').value = statusBgColor;
    renderStatusOverlay();
  };
});
$('statusBgColour').addEventListener('input', () => { statusBgColor = $('statusBgColour').value; renderStatusOverlay(); });
document.querySelectorAll('[data-status-style]').forEach(btn => {
  btn.onclick = () => {
    const key = btn.dataset.statusStyle;
    if (key === 'noBorder') $('statusTextBg').checked = $('statusTextBg').checked ? false : true;
    else statusStyleState[key] = !statusStyleState[key];
    renderStatusOverlay();
  };
});
document.querySelectorAll('[data-status-pos]').forEach(btn => {
  btn.onclick = () => {
    const [x, y] = btn.dataset.statusPos.split(',').map(Number);
    statusTextX = x; statusTextY = y; renderStatusOverlay();
  };
});
(function dragStatusText() {
  const overlay = $('statusTextOverlay');
  let dragging = false;
  overlay.addEventListener('pointerdown', event => {
    dragging = true;
    overlay.setPointerCapture(event.pointerId);
  });
  overlay.addEventListener('pointermove', event => {
    if (!dragging) return;
    const rect = $('statusPreview').getBoundingClientRect();
    statusTextX = Math.max(5, Math.min(95, ((event.clientX - rect.left) / rect.width) * 100));
    statusTextY = Math.max(5, Math.min(95, ((event.clientY - rect.top) / rect.height) * 100));
    renderStatusOverlay();
  });
  overlay.addEventListener('pointerup', () => { dragging = false; });
  overlay.addEventListener('pointercancel', () => { dragging = false; });
})();
$('statusCancelBtn').onclick = () => document.querySelector('[data-page="home"]').click();
$('statusForm').onsubmit = async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button[type="submit"]');
  btn.disabled = true;
  setUploadRetry(() => $('statusForm').requestSubmit());
  try {
    let media = null;
    if (selectedStatusFile) {
      const progress = { before: 0, total: selectedStatusFile.size };
      media = await uploadOneMedia(selectedStatusFile, 'Status', progress);
    }
    const payload = {
      text: $('statusText').value, media,
      audioLibraryPostId: $('statusSongSelect').value, audience: $('statusAudience').value,
      textFont: $('statusFont').value, textColor: $('statusColour').value,
      textX: statusTextX, textY: statusTextY,
      textSize: Number($('statusTextSize').value), textBg: $('statusTextBg').checked,
      textBold: statusStyleState.bold, textShadow: statusStyleState.shadow, textOutline: statusStyleState.outline, bgColor: statusBgColor,
    };
    if (editingStatusId) {
      await api('/api/statuses/' + editingStatusId, { method: 'PATCH', body: payload });
    } else {
      await api('/api/statuses', { method: 'POST', body: payload });
    }
    document.querySelector('[data-page="home"]').click();
    await loadStatuses();
  } catch (err) {
    $('statusMessage').textContent = err.message;
  } finally { btn.disabled = false; }
};
async function openStatusViewer(groupIndex, statusIndex) {
  currentStatusGroup = groupIndex;
  currentStatusIndex = statusIndex;
  const group = statusGroups[groupIndex];
  if (!group) return;
  const status = group.statuses[statusIndex];
  if (!status) return;
  $('statusViewer').classList.remove('hidden');
  $('statusViewerAuthor').textContent = group.author.name + ' · ' + (statusIndex + 1) + '/' + group.statuses.length;
  const overlay = status.text ? `<div class="status-text-overlay" style="left:${status.textX ?? 50}%;top:${status.textY ?? 50}%;font-family:${escapeHtml(status.textFont || 'Arial')};color:${escapeHtml(status.textColor || '#ffffff')};font-size:${status.textSize || 32}px;${statusOverlayCss(status)}">${escapeHtml(status.text)}</div>` : '';
  $('statusViewerBody').innerHTML = (status.mediaType === 'image'
    ? `<div class="status-media-wrap"><img src="${escapeHtml(status.mediaUrl)}" alt="Status">${overlay}</div>`
    : status.mediaType === 'video'
      ? `<div class="status-media-wrap"><video src="${escapeHtml(status.mediaUrl)}" controls autoplay playsinline ${status.audioUrl ? 'muted' : ''}></video>${overlay}</div>`
      : `<div class="status-media-wrap"><div class="status-text-only"${status.bgColor ? ` style="background:${escapeHtml(status.bgColor)}"` : ''}></div>${overlay}</div>`)
    + (status.audioUrl ? `<div class="song-card"><strong>🎵 ${escapeHtml(status.audioName || 'Status Song')}</strong><audio class="status-song" src="${escapeHtml(status.audioUrl)}" controls autoplay></audio></div>` : '');
  $('statusViewerText').textContent = '';
  $('statusLikeBtn').textContent = (status.likedByMe ? '❤️ Liked ' : '🤍 Like ') + status.likes;
  $('statusViews').textContent = '👁️ ' + status.views;
  $('statusDeleteBtn').classList.toggle('hidden', status.author.id !== me.id);
  $('statusEditBtn').classList.toggle('hidden', status.author.id !== me.id);
  if (status.author.id !== me.id && !status.seenByMe) {
    try {
      const result = await api('/api/statuses/' + status.id + '/view', { method: 'POST', body: {} });
      status.seenByMe = true;
      status.views = result.views;
      $('statusViews').textContent = '👁️ ' + status.views;
    } catch {}
  }
}
function closeStatusViewer() {
  $('statusViewer').classList.add('hidden');
  $('statusViewerBody').innerHTML = '';
  loadStatuses();
}
$('statusCloseBtn').onclick = closeStatusViewer;
$('statusNextBtn').onclick = () => {
  const group = statusGroups[currentStatusGroup];
  if (currentStatusIndex + 1 < group.statuses.length) openStatusViewer(currentStatusGroup, currentStatusIndex + 1);
  else if (currentStatusGroup + 1 < statusGroups.length) openStatusViewer(currentStatusGroup + 1, 0);
  else closeStatusViewer();
};
$('statusPrevBtn').onclick = () => {
  if (currentStatusIndex > 0) openStatusViewer(currentStatusGroup, currentStatusIndex - 1);
  else if (currentStatusGroup > 0) {
    const prev = statusGroups[currentStatusGroup - 1];
    openStatusViewer(currentStatusGroup - 1, prev.statuses.length - 1);
  }
};
$('statusLikeBtn').onclick = async () => {
  const status = statusGroups[currentStatusGroup].statuses[currentStatusIndex];
  try {
    const result = await api('/api/statuses/' + status.id + '/like', { method: 'POST', body: {} });
    status.likedByMe = result.liked;
    status.likes = result.likes;
    $('statusLikeBtn').textContent = (status.likedByMe ? '❤️ Liked ' : '🤍 Like ') + status.likes;
  } catch (err) { alert(err.message); }
};
$('statusEditBtn').onclick = () => {
  const status = statusGroups[currentStatusGroup].statuses[currentStatusIndex];
  openStatusEdit(status);
};
$('statusDeleteBtn').onclick = async () => {
  const status = statusGroups[currentStatusGroup].statuses[currentStatusIndex];
  if (!confirm('Ye status delete kar dein?')) return;
  try {
    await api('/api/statuses/' + status.id, { method: 'DELETE' });
    closeStatusViewer();
  } catch (err) { alert(err.message); }
};




// ---------- Camera, filters and Live ----------
const FILTERS = {
  none: 'none',
  warm: 'sepia(.35) saturate(1.4) hue-rotate(-10deg)',
  cool: 'saturate(1.2) hue-rotate(15deg) brightness(1.05)',
  vivid: 'saturate(1.8) contrast(1.15)',
  mono: 'grayscale(1) contrast(1.1)',
  vintage: 'sepia(.7) contrast(.9) brightness(1.05)',
  bright: 'brightness(1.25) saturate(1.2)',
  kashmir: 'brightness(1.15) saturate(.85) hue-rotate(10deg) contrast(1.05)',
};
let cameraStream = null;
let cameraFacing = 'user';
let cameraTarget = 'post';
let cameraFilter = 'none';
let mediaRecorder = null;
let recordedChunks = [];

let cameraMicMissing = false;
async function startCamera(videoEl) {
  stopCamera();
  cameraMicMissing = false;
  const video = { facingMode: cameraFacing, width: { ideal: 720 }, height: { ideal: 1280 } };
  const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
  // v110: mic busy ho (Android "Could not start audio source") to poora
  // camera kala na ho. Pehle video+audio, phir saada constraints, phir
  // sirf video - chehra nazar aaye, mic baad mein alag se jod lete hain.
  const attempts = [
    { video, audio },
    { video: { facingMode: cameraFacing }, audio: true },
    { video: true, audio: true },
    { video, audio: false },
    { video: true, audio: false },
  ];
  let lastErr = null;
  for (const constraints of attempts) {
    try {
      cameraStream = await navigator.mediaDevices.getUserMedia(constraints);
      break;
    } catch (err) { lastErr = err; cameraStream = null; }
  }
  if (!cameraStream) throw lastErr || new Error('camera');
  if (!cameraStream.getAudioTracks().length) {
    cameraMicMissing = true;
    // Mic thodi dair baad alag se try karo (doosri app chhod de to mil jata hai)
    setTimeout(async () => {
      if (!cameraStream || cameraStream.getAudioTracks().length) return;
      try {
        const mic = await navigator.mediaDevices.getUserMedia({ audio });
        mic.getAudioTracks().forEach(tr => cameraStream.addTrack(tr));
        cameraMicMissing = false;
        if (typeof applyLiveMediaTracks === 'function') applyLiveMediaTracks();
        const st = document.getElementById('liveStatus');
        if (st && /mic|Microphone|مائیک|الميكروفون/i.test(st.textContent)) st.textContent = t('cameraReady');
      } catch {}
    }, 1500);
  }
  videoEl.muted = true; videoEl.playsInline = true;
  videoEl.srcObject = cameraStream;
  videoEl.style.filter = FILTERS[cameraFilter] || 'none';
  try { await videoEl.play(); } catch {}
  return cameraStream;
}
function cameraStatusText() {
  return cameraMicMissing ? t('micBusyCameraOn') : t('cameraReady');
}
function stopCamera() {
  if (cameraStream) cameraStream.getTracks().forEach(track => track.stop());
  cameraStream = null;
}
async function openCamera(target) {
  cameraTarget = target;
  showOnlyPage('camera');
  try {
    await startCamera($('cameraPreview'));
    $('cameraMessage').textContent = 'Camera is on. Choose a filter and take a photo or video.';
  } catch {
    $('cameraMessage').textContent = t('cameraPermFail');
  }
}
$('cameraBtn').onclick = () => openCamera('post');
if($('statusCameraBtn'))$('statusCameraBtn').onclick = () => openCamera('status');
$('cameraBackBtn').onclick = () => {
  stopCamera();
  if (cameraTarget === 'status') showOnlyPage('status-create');
  else document.querySelector('[data-page="create"]').click();
};
document.querySelectorAll('#cameraFilters button').forEach(btn => {
  btn.onclick = () => {
    cameraFilter = btn.dataset.filter;
    document.querySelectorAll('#cameraFilters button').forEach(x => x.classList.toggle('active', x === btn));
    $('cameraPreview').style.filter = FILTERS[cameraFilter];
  };
});
$('flipCameraBtn').onclick = async () => {
  cameraFacing = cameraFacing === 'user' ? 'environment' : 'user';
  try { await startCamera($('cameraPreview')); } catch { $('cameraMessage').textContent = 'Other camera could not open.'; }
};
function selectPostFile(file) {
  const kind = mediaKind(file);
  if (!kind) return;
  if (kind === 'video') clearSelectedKind('image');
  if (kind === 'image') clearSelectedKind('video');
  clearSelectedKind(kind);
  selectedFiles[kind] = file;
  selectedUrls[kind] = URL.createObjectURL(file);
  renderMediaPreview();
}
function useCapturedFile(file) {
  stopCamera();
  if (cameraTarget === 'status') {
    selectedStatusFile = file;
    if (selectedStatusUrl) URL.revokeObjectURL(selectedStatusUrl);
    selectedStatusUrl = URL.createObjectURL(file);
    $('statusPreview').querySelectorAll('img,video').forEach(el => el.remove());
    $('statusPreview').insertAdjacentHTML('afterbegin', file.type.startsWith('video/')
      ? `<video src="${selectedStatusUrl}" controls playsinline></video>`
      : `<img src="${selectedStatusUrl}" alt="Status camera">`);
    renderStatusOverlay();
    showOnlyPage('status-create');
  } else {
    selectPostFile(file);
    document.querySelector('[data-page="create"]').click();
  }
}
$('takePhotoBtn').onclick = () => {
  const video = $('cameraPreview');
  if (!video.videoWidth) return;
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth; canvas.height = video.videoHeight;
  const ctx = canvas.getContext('2d');
  ctx.filter = FILTERS[cameraFilter] || 'none';
  ctx.drawImage(video, 0, 0);
  canvas.toBlob(blob => {
    if (blob) useCapturedFile(new File([blob], 'hariza-photo.jpg', { type: 'image/jpeg' }));
  }, 'image/jpeg', 0.92);
};
$('recordVideoBtn').onclick = () => {
  if (mediaRecorder && mediaRecorder.state === 'recording') {
    mediaRecorder.stop();
    $('recordVideoBtn').textContent = '🔴 Record Video';
    return;
  }
  if (!cameraStream) return;
  const video = $('cameraPreview');
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth || 720; canvas.height = video.videoHeight || 1280;
  const ctx = canvas.getContext('2d');
  let drawing = true;
  const draw = () => {
    if (!drawing) return;
    ctx.filter = FILTERS[cameraFilter] || 'none';
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    requestAnimationFrame(draw);
  };
  draw();
  const stream = canvas.captureStream(30);
  cameraStream.getAudioTracks().forEach(track => stream.addTrack(track));
  recordedChunks = [];
  const mime = MediaRecorder.isTypeSupported('video/mp4') ? 'video/mp4' : 'video/webm';
  mediaRecorder = new MediaRecorder(stream, { mimeType: mime });
  mediaRecorder.ondataavailable = e => { if (e.data.size) recordedChunks.push(e.data); };
  mediaRecorder.onstop = () => {
    drawing = false;
    const ext = mime === 'video/mp4' ? 'mp4' : 'webm';
    useCapturedFile(new File(recordedChunks, 'hariza-video.' + ext, { type: mime }));
  };
  mediaRecorder.start();
  $('recordVideoBtn').textContent = '⏹ Stop Recording';
  $('cameraMessage').textContent = 'Video record ho rahi hai...';
};

// Live WebRTC (small free mesh; host sends camera to viewers)
let currentLiveId = '';
let livePeers = {};
let livePollTimer = null;
let liveSince = '0';
const rtcConfig = { iceServers: [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302',
           'stun:stun2.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
] };

async function sendLiveSignal(to, type, data) {
  await api('/api/live/' + currentLiveId + '/signal', { method: 'POST', body: { to, type, data } });
}
let liveRemoteStreams = {};
let livePendingIce = {};
let liveGuestAutoTried = new Set();
let liveGuestStarting = false;
let livePeerStates = {};
let liveAudioUnlocked = false;
// Browser unmuted autoplay rok sakta hai: play() fail ho to Tap-to-hear
// chip dikhao, ek tap par saari live awaz chala do (host + guest dono).
function playLiveMedia(el) {
  if (!el || !el.srcObject) return;
  const pr = el.play && el.play();
  if (pr && pr.catch) pr.catch(() => { if (!el.muted) showTapToHear(); });
}
function showTapToHear() {
  if (liveAudioUnlocked) return;
  let chip = document.getElementById('liveTapToHear');
  if (!chip) {
    chip = document.createElement('button');
    chip.type = 'button'; chip.id = 'liveTapToHear'; chip.className = 'live-tap-to-hear';
    chip.onclick = unlockLiveAudio;
    const stage = document.querySelector('.live-watch-stage');
    if (stage) stage.appendChild(chip);
  }
  chip.textContent = t('tapToHear');
  chip.classList.remove('hidden');
}
function unlockLiveAudio() {
  liveAudioUnlocked = true;
  const chip = document.getElementById('liveTapToHear');
  if (chip) chip.classList.add('hidden');
  document.querySelectorAll('#liveRemote,#liveSongRemote,[data-guest-tile] video').forEach(el => {
    if (el.srcObject && !el.muted) el.play().catch(() => {});
  });
}
document.addEventListener('pointerdown', () => {
  if (currentLiveId && !liveAudioUnlocked) unlockLiveAudio();
}, { passive: true });
function attachGuestStream(userId) {
  const tile = document.querySelector('[data-guest-tile="' + userId + '"]');
  if (!tile) return;
  const video = tile.querySelector('video');
  const stream = userId === myUserId() ? cameraStream : liveRemoteStreams[userId];
  if (video && stream && video.srcObject !== stream) video.srcObject = stream;
  if (video && stream) playLiveMedia(video);
  tile.classList.toggle('has-stream', !!stream);
  const status = tile.querySelector('.live-guest-status');
  if (status && stream && tile.dataset.guestStatus === 'accepted') status.textContent = t('guestOnMic');
}
function addLocalTracksToPeer(peer) {
  if (!cameraStream) return;
  cameraStream.getTracks().forEach(track => {
    if (!peer.getSenders().some(sender => sender.track === track)) peer.addTrack(track, cameraStream);
  });
}
async function flushPendingIce(remoteId, peer) {
  const queued = livePendingIce[remoteId] || [];
  delete livePendingIce[remoteId];
  for (const candidate of queued) {
    try { await peer.addIceCandidate(new RTCIceCandidate(candidate)); } catch {}
  }
}
async function sendLiveOffer(remoteId, peer, iceRestart = false) {
  if (!peer || peer._makingOffer || peer.signalingState !== 'stable') return false;
  peer._makingOffer = true;
  try {
    const offer = await peer.createOffer(iceRestart ? { iceRestart: true } : undefined);
    if (peer.signalingState !== 'stable') return false;
    await peer.setLocalDescription(offer);
    await sendLiveSignal(remoteId, 'offer', offer);
    return true;
  } catch { return false; } finally { peer._makingOffer = false; }
}
function makePeer(remoteId, isHost) {
  if (livePeers[remoteId]) return livePeers[remoteId];
  const peer = new RTCPeerConnection(rtcConfig);
  livePeers[remoteId] = peer;
  peer.onicecandidate = e => {
    if (e.candidate) sendLiveSignal(remoteId, 'ice', e.candidate).catch(() => {});
  };
  if ((isHost || liveIsGuest) && cameraStream) addLocalTracksToPeer(peer);
  if (isHost && liveSongStream) {
    liveSongStream.getAudioTracks().forEach(track => peer.addTrack(track, liveSongStream));
  }
  peer.onnegotiationneeded = () => {
    if (!liveIsHost && !liveIsGuest) return;
    sendLiveOffer(remoteId, peer);
  };
  peer.ontrack = e => {
    // Audio/video/song alag streams mein aa sakte hain: ek hi merged
    // stream mein jama karo, warna doosra track pehle ko overwrite
    // karke tile kaala / awaz band kar deta tha.
    let stream = liveRemoteStreams[remoteId];
    if (!stream || stream === cameraStream) { stream = new MediaStream(); liveRemoteStreams[remoteId] = stream; }
    const incoming = (e.streams && e.streams[0]) ? e.streams[0].getTracks() : [e.track];
    for (const tr of incoming) {
      if (!stream.getTracks().some(x => x.id === tr.id)) stream.addTrack(tr);
    }
    if (remoteId === liveHostId) {
      const remote = $('liveRemote');
      if (remote.srcObject !== stream) remote.srcObject = stream;
      remote.muted = false;
      playLiveMedia(remote);
      const hostTile = document.querySelector('[data-host-seat] video');
      if (hostTile && stream.getVideoTracks().length && hostTile.srcObject !== stream) {
        hostTile.srcObject = stream; hostTile.play().catch(() => {});
      }
    } else {
      attachGuestStream(remoteId);
    }
    if (lastLiveState) renderGuests(lastLiveState);
  };
  peer.onconnectionstatechange = () => {
    livePeerStates[remoteId] = peer.connectionState;
    if (peer.connectionState === 'connected') {
      peer._iceRetries = 0;
      if (lastLiveState) renderGuests(lastLiveState);
      return;
    }
    if ((peer.connectionState === 'disconnected' || peer.connectionState === 'failed') &&
        (liveIsHost || liveIsGuest)) {
      peer._iceRetries = (peer._iceRetries || 0) + 1;
      if (peer._iceRetries <= 3) {
        setTimeout(() => {
          if (livePeers[remoteId] === peer && peer.connectionState !== 'connected') {
            // Sirf restartIce() kaafi nahi: naya offer bhejna lazmi hai.
            if (peer.signalingState === 'stable') sendLiveOffer(remoteId, peer, true);
            else sendLiveSignal(remoteId, 're-offer', {}).catch(() => {});
          }
        }, 1200 * peer._iceRetries);
      } else if (liveIsHost || liveIsGuest) {
        $('liveWatchMsg').textContent = t('guestConnWeak');
        $('liveStatus').textContent = t('guestConnWeak');
      }
      if (lastLiveState) renderGuests(lastLiveState);
    }
  };
  return peer;
}
async function handleLiveSignal(signal) {
  const isHost = $('endLiveBtn') && !$('endLiveBtn').classList.contains('hidden');
  if (signal.type === 'join' && isHost) {
    const peer = makePeer(signal.from, true);
    addLocalTracksToPeer(peer);
    await sendLiveOffer(signal.from, peer);
  } else if (signal.type === 'guest-ready' && isHost) {
    // Guest mic par aa gaya: use dobara offer bhejne ko kaho taake us ke
    // audio/video tracks lazmi host tak aayein (negotiationneeded par
    // bharosa kaafi nahi tha, tile Connecting par atak jati thi).
    makePeer(signal.from, true);
    await sendLiveSignal(signal.from, 're-offer', {});
  } else if (signal.type === 're-offer' && liveIsGuest) {
    const peer = makePeer(signal.from, false);
    addLocalTracksToPeer(peer);
    await sendLiveOffer(signal.from, peer);
  } else if (signal.type === 'guest-leave') {
    if (signal.from !== liveHostId) {
      delete liveRemoteStreams[signal.from];
      const tile = document.querySelector('[data-guest-tile="' + signal.from + '"] video');
      if (tile) tile.srcObject = null;
    }
    if (liveIsHost && livePeers[signal.from]) {
      // Keep the host->viewer peer so they can keep watching; just drop
      // their guest tracks by renegotiating without them is not needed
      // because the guest removes its senders before leaving.
    }
  } else if (signal.type === 'offer') {
    const peer = makePeer(signal.from, false);
    if (peer.signalingState !== 'stable') {
      // Glare (both sides offered): roll back our offer and accept theirs.
      try { await peer.setLocalDescription({ type: 'rollback' }); } catch {}
    }
    await peer.setRemoteDescription(new RTCSessionDescription(signal.data));
    await flushPendingIce(signal.from, peer);
    const answer = await peer.createAnswer();
    await peer.setLocalDescription(answer);
    await sendLiveSignal(signal.from, 'answer', answer);
  } else if (signal.type === 'answer') {
    const peer = livePeers[signal.from];
    if (peer && peer.signalingState === 'have-local-offer') {
      await peer.setRemoteDescription(new RTCSessionDescription(signal.data));
      await flushPendingIce(signal.from, peer);
    }
  } else if (signal.type === 'ice') {
    const peer = livePeers[signal.from] || makePeer(signal.from, false);
    if (peer && signal.data) {
      if (peer.remoteDescription) {
        try { await peer.addIceCandidate(new RTCIceCandidate(signal.data)); } catch {}
      } else {
        (livePendingIce[signal.from] = livePendingIce[signal.from] || []).push(signal.data);
      }
    }
  }
}
let liveIsHost = false;
let liveCommentsOn = true;
let liveSeenGifts = new Set();
let liveLastHearts = 0;
let liveTapIcon = localStorage.getItem('hariza-live-tap-icon') || 'heart';
if (!['heart','hariza','music','star','rose'].includes(liveTapIcon)) liveTapIcon = 'heart';
let liveSeenTapEvents = new Set(); let liveTapEventsPrimed = false;
let livePendingTaps = 0; let livePendingTapIcon = liveTapIcon; let liveTapTimer = null;
let liveMicOn = true; let liveCameraOn = true; let liveMediaStates = {};
let liveShareSelected = new Set(); let liveShareSearchTimer = null;
let liveCoinBalance = 0;
let liveGiftsOn = true;
let liveHostId = ''; let liveIsGuest = false; let liveQuestionMode = false;
let liveGuestOffered = new Set(); let liveReplayRecorder = null; let liveReplayChunks = [];
let liveSongCtx = null; let liveSongGain = null; let liveSongStream = null; let liveSongs = [];
let liveMyAudio = null;
let lastLiveState = null;
let liveHostFollow = { id:'', followedByMe:false, followRequested:false };
let liveChatVisible = true;
let liveMyFanLevel = 0; let liveSpeakCtx = null;
const LIVE_TOPIC_KEYS = { chat:'topicChat', funny:'topicFunny', music:'topicMusic', qa:'topicQa', business:'topicBusiness', other:'topicOther' };
function liveTopicLabel(topic) { return t(LIVE_TOPIC_KEYS[topic] || 'topicChat'); }
function renderLiveTitleChips() {
  const box = $('liveTitleChips'); if (!box) return;
  box.innerHTML = [1,2,3,4,5].map(n =>
    '<button type="button" class="live-title-chip" data-title-chip="' + n + '">' +
    escapeHtml(t('titleChip' + n)) + '</button>').join('');
  box.querySelectorAll('[data-title-chip]').forEach(chip => {
    chip.onclick = () => {
      $('liveTitle').value = t('titleChip' + chip.dataset.titleChip);
      box.querySelectorAll('.live-title-chip').forEach(c => c.classList.remove('selected'));
      chip.classList.add('selected');
    };
  });
}
const LIVE_TAP_SYMBOLS = { heart:'❤️', hariza:'H', music:'🎵', star:'⭐', rose:'🌹' };
function formatCompactCount(value) {
  const n = Math.max(0, Math.floor(Number(value) || 0));
  if (n < 1000) return String(n);
  const units = [[1000000000,'B'],[1000000,'M'],[1000,'K']];
  for (const [size, suffix] of units) {
    if (n >= size) {
      const scaled = n / size;
      const text = scaled.toFixed(1).replace(/\.0$/, '');
      return text + suffix;
    }
  }
  return String(n);
}
function updateLiveTapCount(total) {
  const compact = formatCompactCount(total);
  const text = '❤️ ' + compact;
  if ($('liveTapCountHost')) $('liveTapCountHost').textContent = text;
  if ($('liveTapCountWatch')) $('liveTapCountWatch').textContent = text;
  if ($('liveRailTapCount')) $('liveRailTapCount').textContent = compact;
  if ($('liveRailTapIcon')) {
    $('liveRailTapIcon').textContent = LIVE_TAP_SYMBOLS[liveTapIcon];
    $('liveRailTapIcon').classList.toggle('live-tap-hariza', liveTapIcon === 'hariza');
  }
}
function spawnLiveTapIcon(icon, clientX, clientY) {
  const layer = $('liveHeartsLayer'); if (!layer) return;
  const key = LIVE_TAP_SYMBOLS[icon] ? icon : 'heart';
  const h = document.createElement('span');
  h.className = 'live-floating-heart' + (key === 'hariza' ? ' live-floating-hariza' : '');
  h.textContent = LIVE_TAP_SYMBOLS[key];
  if (clientX && layer.getBoundingClientRect) {
    const rect = layer.getBoundingClientRect();
    h.style.left = Math.max(0, Math.min(rect.width - 34, clientX - rect.left - 15)) + 'px';
    h.style.right = 'auto';
    if (clientY) h.style.bottom = Math.max(0, Math.min(rect.height - 34, rect.bottom - clientY - 15)) + 'px';
  } else {
    h.style.right = (66 + Math.random() * 34) + 'px';
    h.style.bottom = '118px';
  }
  layer.appendChild(h);
  setTimeout(() => h.remove(), 2200);
}
function spawnLiveHeart() { spawnLiveTapIcon(liveTapIcon); }
async function flushLiveTaps() {
  clearTimeout(liveTapTimer); liveTapTimer = null;
  if (!currentLiveId || !livePendingTaps) { livePendingTaps = 0; return; }
  const count = Math.min(20, livePendingTaps);
  const icon = livePendingTapIcon;
  livePendingTaps -= count;
  try {
    const data = await api('/api/live/' + currentLiveId + '/heart',
      { method:'POST', body:{ icon, count } });
    liveLastHearts = data.hearts;
    updateLiveTapCount(data.hearts);
    if (data.tapEvent) liveSeenTapEvents.add(data.tapEvent.id);
  } catch {}
  if (livePendingTaps > 0) liveTapTimer = setTimeout(flushLiveTaps, 250);
}
function tapLiveIcon(clientX, clientY) {
  if (!currentLiveId) return;
  spawnLiveTapIcon(liveTapIcon, clientX, clientY);
  updateLiveTapCount(liveLastHearts + livePendingTaps + 1);
  if (livePendingTaps && livePendingTapIcon !== liveTapIcon) flushLiveTaps();
  livePendingTapIcon = liveTapIcon;
  livePendingTaps += 1;
  clearTimeout(liveTapTimer);
  liveTapTimer = setTimeout(flushLiveTaps, 500);
}
function applyLiveMediaTracks() {
  if (!cameraStream) return;
  cameraStream.getAudioTracks().forEach(tr => { tr.enabled = liveMicOn; });
  cameraStream.getVideoTracks().forEach(tr => { tr.enabled = liveCameraOn; });
}
function updateLiveMediaButtons() {
  const hasAudio = !!(cameraStream && cameraStream.getAudioTracks().length);
  const hasVideo = !!(cameraStream && cameraStream.getVideoTracks().length);
  [['liveHostMicBtn', hasAudio], ['liveGuestMicBtn', hasAudio]].forEach(([id, ok]) => {
    const btn = $(id); if (!btn) return;
    btn.textContent = liveMicOn ? t('micOn') : t('micOff');
    btn.classList.toggle('live-media-off', !liveMicOn);
    btn.disabled = !ok; btn.setAttribute('aria-pressed', String(!liveMicOn));
  });
  [['liveHostCameraBtn', hasVideo], ['liveGuestCameraBtn', hasVideo]].forEach(([id, ok]) => {
    const btn = $(id); if (!btn) return;
    btn.textContent = liveCameraOn ? t('cameraOn') : t('cameraOff');
    btn.classList.toggle('live-media-off', !liveCameraOn);
    btn.disabled = !ok; btn.setAttribute('aria-pressed', String(!liveCameraOn));
  });
  const guestControls = $('liveGuestMediaControls');
  if (guestControls) guestControls.classList.toggle('hidden', !liveIsGuest);
  const showMediaRail = !!(currentLiveId && (liveIsHost || liveIsGuest));
  const railMic = $('liveRailMicBtn'), railCamera = $('liveRailCameraBtn');
  if (railMic) {
    railMic.classList.toggle('hidden', !showMediaRail);
    railMic.classList.toggle('live-media-off', !liveMicOn);
    railMic.querySelector('.live-rail-icon').textContent = liveMicOn ? '🎤' : '🔇';
    railMic.disabled = !hasAudio;
    railMic.setAttribute('aria-pressed', String(!liveMicOn));
  }
  if (railCamera) {
    railCamera.classList.toggle('hidden', !showMediaRail);
    railCamera.classList.toggle('live-media-off', !liveCameraOn);
    railCamera.querySelector('.live-rail-icon').textContent = liveCameraOn ? '📷' : '🚫';
    railCamera.disabled = !hasVideo;
    railCamera.setAttribute('aria-pressed', String(!liveCameraOn));
  }
  if ($('liveHostMore')) $('liveHostMore').classList.toggle('hidden', !liveIsHost);
  if ($('liveViewerMore')) $('liveViewerMore').classList.toggle('hidden', liveIsHost);
}
async function sendLiveMediaState() {
  updateLiveMediaButtons();
  if (!currentLiveId || (!liveIsHost && !liveIsGuest)) return;
  try {
    const data = await api('/api/live/' + currentLiveId + '/media-state',
      { method:'POST', body:{ micOn:liveMicOn, cameraOn:liveCameraOn } });
    liveMediaStates = data.mediaStates || liveMediaStates;
    renderLiveMediaBadges();
  } catch {}
}
function toggleLiveMic() {
  if (!cameraStream || !cameraStream.getAudioTracks().length) return;
  liveMicOn = !liveMicOn; applyLiveMediaTracks(); sendLiveMediaState();
}
function toggleLiveCamera() {
  if (!cameraStream || !cameraStream.getVideoTracks().length) return;
  liveCameraOn = !liveCameraOn; applyLiveMediaTracks(); sendLiveMediaState();
}
function renderLiveMediaBadges() {
  const box = $('liveMediaBadges'); if (!box) return;
  const states = Object.values(liveMediaStates || {});
  box.innerHTML = states.map(st =>
    '<span class="live-media-badge">@' + escapeHtml(st.username || '') + ' ' +
    (st.micOn === false ? '🔇' : '🎤') + ' ' +
    (st.cameraOn === false ? '📷✕' : '📷') + '</span>').join(' ');
  document.querySelectorAll('[data-guest-tile]').forEach(tile => {
    const st = (liveMediaStates || {})[tile.dataset.guestTile];
    const label = tile.querySelector('.live-guest-name') || tile.querySelector('span');
    if (label && st) {
      const base = label.textContent.replace(/ [🎤🔇].*$/, '');
      label.textContent = base + ' ' + (st.micOn === false ? '🔇' : '🎤') +
        (st.cameraOn === false ? ' 📷✕' : '');
    }
  });
}
function closeLiveSheets(except = '') {
  if (except !== 'gifts' && $('liveGifts')) $('liveGifts').classList.add('hidden');
  if (except !== 'share' && $('liveSharePanel')) $('liveSharePanel').classList.add('hidden');
  if (except !== 'more' && $('liveMoreSheet')) $('liveMoreSheet').classList.add('hidden');
  if ($('liveRailMoreBtn')) $('liveRailMoreBtn').setAttribute('aria-expanded',
    String(!!($('liveMoreSheet') && !$('liveMoreSheet').classList.contains('hidden'))));
}
function liveSheetOpen() {
  return ['liveGifts','liveSharePanel','liveMoreSheet'].some(id => $(id) && !$(id).classList.contains('hidden'));
}
function toggleLiveMoreSheet() {
  const sheet = $('liveMoreSheet'); if (!sheet) return;
  const opening = sheet.classList.contains('hidden');
  if (opening) document.querySelectorAll('.live-more-group').forEach(group => { group.open = false; });
  closeLiveSheets(opening ? 'more' : '');
  sheet.classList.toggle('hidden', !opening);
  if ($('liveRailMoreBtn')) $('liveRailMoreBtn').setAttribute('aria-expanded', String(opening));
}
function syncHostRoomVideo() {
  // v85: host camera lives ONLY inside the host tile. #liveRemote is a
  // hidden audio carrier for viewers, never a full-screen background.
  if (!liveIsHost) return;
  const remote = $('liveRemote');
  if (remote && remote.srcObject === cameraStream) remote.srcObject = null;
  const tileVideo = document.querySelector('[data-host-seat] video');
  if (tileVideo && cameraStream && tileVideo.srcObject !== cameraStream) {
    tileVideo.srcObject = cameraStream;
    tileVideo.play().catch(() => {});
  }
  if (tileVideo) tileVideo.style.filter = FILTERS[cameraFilter] || 'none';
}
function enterLiveRoom() {
  liveMyFanLevel = 0;
  closeLiveSheets();
  liveChatVisible = true;
  if ($('liveChatOverlay')) $('liveChatOverlay').classList.remove('hidden');
  if ($('liveRailCommentsBtn')) $('liveRailCommentsBtn').setAttribute('aria-pressed', 'true');
  if ($('liveEmojiPicker')) $('liveEmojiPicker').classList.add('hidden');
  if ($('page-live')) $('page-live').classList.add('live-room-active');
  if ($('liveWatch')) {
    $('liveWatch').classList.remove('hidden', 'live-summary-mode');
    $('liveWatch').classList.add('live-room');
  }
  // Every Live starts solo full screen until renderGuests sees a guest.
  const startStage = document.querySelector('.live-watch-stage');
  if (startStage) { startStage.classList.add('live-solo-mode'); startStage.classList.remove('live-multi-mode'); }
  if ($('liveGuestGrid')) { $('liveGuestGrid').classList.add('live-solo-mode'); $('liveGuestGrid').classList.remove('live-multi-mode'); }
  if (liveIsHost) syncHostRoomVideo();
  else if ($('liveRemote')) $('liveRemote').muted = false;
  updateLiveMediaButtons();
}
function exitLiveRoom(showSummary = false) {
  closeLiveSheets();
  if ($('page-live')) $('page-live').classList.remove('live-room-active');
  if ($('liveWatch')) {
    $('liveWatch').classList.remove('live-room');
    $('liveWatch').classList.toggle('live-summary-mode', showSummary);
    $('liveWatch').classList.toggle('hidden', !showSummary);
  }
  updateLiveMediaButtons();
  if (showSummary && $('liveSummary')) setTimeout(() => $('liveSummary').scrollIntoView({ behavior:'smooth', block:'center' }), 50);
}
function renderLiveIdentity(data) {
  const host = data && data.host;
  if (!host) return;
  if (liveHostFollow.id !== host.id) {
    liveHostFollow = { id:host.id, followedByMe:!!host.followedByMe, followRequested:!!host.followRequested };
  } else if (typeof host.followedByMe === 'boolean') {
    liveHostFollow.followedByMe = host.followedByMe;
    liveHostFollow.followRequested = !!host.followRequested;
  }
  const avatarBtn = $('liveHostAvatarBtn');
  if (avatarBtn) {
    avatarBtn.innerHTML = avatarHtml(host);
    avatarBtn.dataset.userProfile = host.id;
    avatarBtn.setAttribute('aria-label', host.name || host.username || 'Host');
  }
  if ($('liveHostName')) $('liveHostName').innerHTML = escapeHtml(host.name || host.username || 'HARIZA') + verifiedBadge(host);
  if ($('liveHostUsername')) $('liveHostUsername').textContent = '@' + (host.username || '');
  const followBtn = $('liveFollowBtn');
  if (followBtn) {
    const own = host.id === myUserId();
    followBtn.classList.toggle('hidden', own);
    followBtn.textContent = liveHostFollow.followedByMe ? t('following')
      : liveHostFollow.followRequested ? t('requested') : t('follow');
    followBtn.classList.toggle('following', !!(liveHostFollow.followedByMe || liveHostFollow.followRequested));
  }
}
function liveShareLink() {
  return location.origin + location.pathname + '?live=' + encodeURIComponent(currentLiveId || '');
}
async function loadLiveShareFriends() {
  const box = $('liveShareFriends'); if (!box || !currentLiveId) return;
  const q = $('liveShareSearch').value.trim();
  try {
    const data = await api('/api/live/' + currentLiveId + '/share/friends' +
      (q ? '?q=' + encodeURIComponent(q) : ''));
    box.innerHTML = data.friends.length ? data.friends.map(u =>
      '<button type="button" class="live-share-friend' +
      (liveShareSelected.has(u.id) ? ' selected' : '') +
      '" data-share-friend="' + escapeHtml(u.id) + '">' +
      (u.profilePicUrl ? '<img src="' + escapeHtml(u.profilePicUrl) + '" alt="">'
        : '<span class="live-share-initial">' + escapeHtml((u.name || 'H')[0].toUpperCase()) + '</span>') +
      '<span><strong>' + escapeHtml(u.name) + '</strong><small>@' + escapeHtml(u.username) +
      '</small></span><span class="live-share-check">' +
      (liveShareSelected.has(u.id) ? '✓' : '') + '</span></button>').join('')
      : '<p class="empty">' + escapeHtml(t('noShareFriends')) + '</p>';
    box.querySelectorAll('[data-share-friend]').forEach(btn => {
      btn.onclick = () => {
        const uid = btn.dataset.shareFriend;
        if (liveShareSelected.has(uid)) liveShareSelected.delete(uid);
        else liveShareSelected.add(uid);
        loadLiveShareFriends();
      };
    });
  } catch (err) { $('liveShareMsg').textContent = err.message; }
}
function openLiveSharePanel() {
  if (!currentLiveId) {
    $('liveWatchMsg').textContent = t('joinLiveToShare');
    $('liveStatus').textContent = t('joinLiveToShare');
    return;
  }
  liveShareSelected = new Set();
  $('liveShareMsg').textContent = '';
  $('liveShareSearch').value = '';
  closeLiveSheets('share');
  $('liveSharePanel').classList.remove('hidden');
  loadLiveShareFriends();
}
async function shareLiveOutside() {
  const link = liveShareLink();
  try {
    if (navigator.share) await navigator.share({ title:'HARIZA SOCIAL LIVE', url:link });
    else {
      await navigator.clipboard.writeText(link);
      $('liveShareMsg').textContent = t('linkCopied');
      $('liveWatchMsg').textContent = t('linkCopied');
    }
  } catch {}
}
function giftDisplayName(g) {
  if (!g) return '';
  const lang = currentLang();
  if (lang === 'ur') return g.giftNameUr || g.nameUr || g.giftName || g.name || '';
  if (lang === 'ar') return g.giftNameAr || g.nameAr || g.giftName || g.name || '';
  return g.giftName || g.name || '';
}
function showGiftAnim(gift) {
  const el = $('liveGiftAnim'); if (!el || !gift) return;
  const coins = Number(gift.coins || 0);
  // v121: bara gift = bari animation. 1,000+ big, 10,000+ mega (TikTok jaisa).
  const tier = coins >= 10000 ? 'mega' : (coins >= 1000 || gift.big) ? 'big' : '';
  const rain = tier ? '<span class="live-gift-rain" aria-hidden="true">' +
    Array.from({ length: tier === 'mega' ? 18 : 12 }, (_, i) =>
      '<span style="left:' + ((i * 53) % 96) + '%;animation-delay:' + ((i % 6) * 0.18) + 's">' +
      (i % 3 === 0 ? '✨' : '🪙') + '</span>').join('') + '</span>' : '';
  el.innerHTML = rain + '<span class="live-gift-icon">' + escapeHtml(gift.icon || '🎁') + '</span><strong>@' +
    escapeHtml(gift.senderUsername || '') + '</strong> ' + escapeHtml(t('sentGift')) + ' ' +
    escapeHtml(giftDisplayName(gift)) + ' · ' + fmtCoins(coins) + ' ' + escapeHtml(t('coinsWord'));
  el.title = fmtCoinsExact(coins) + ' ' + t('coinsWord');
  el.classList.remove('hidden', 'live-gift-anim-big', 'live-gift-anim-mega');
  if (tier) el.classList.add(tier === 'mega' ? 'live-gift-anim-mega' : 'live-gift-anim-big');
  el.classList.remove('live-gift-pop'); void el.offsetWidth; el.classList.add('live-gift-pop');
  clearTimeout(showGiftAnim.timer);
  showGiftAnim.timer = setTimeout(() => el.classList.add('hidden'),
    tier === 'mega' ? 6500 : tier === 'big' ? 5000 : 3200);
}

function myUserId() { return (typeof me !== 'undefined' && me && me.id) || ''; }
function renderBattle(data) {
  const bar = $('liveBattleBar'); const b = data.battle;
  $('liveBattleEndBtn').classList.toggle('hidden', !(liveIsHost && b && b.status === 'active'));
  if (!b || b.status === 'rejected') { bar.classList.add('hidden'); bar.innerHTML = ''; return; }
  const scores = b.scores || {};
  const mine = scores[data.hostId] || 0, theirs = scores[b.opponentHostId] || 0;
  const total = Math.max(1, mine + theirs);
  let label = '';
  if (b.status === 'invited') label = '⚔️ ' + t('match') + '…';
  else if (b.status === 'active') {
    const left = Math.max(0, Math.round((new Date(b.endsAt) - Date.now()) / 1000));
    label = '⚔️ ' + fmtCoins(mine) + ' — ' + fmtCoins(theirs) + ' · ' + t('battleEnds') + ' ' +
      Math.floor(left/60) + ':' + String(left%60).padStart(2,'0');
  } else if (b.status === 'ended') {
    label = b.winnerHostId === 'draw' ? '⚔️ ' + t('draw') + ' ' + fmtCoins(mine) + ' — ' + fmtCoins(theirs)
      : '🏆 ' + t('winner') + ': ' + (b.winnerHostId === data.hostId ? '@' + (data.host ? data.host.username : '') : 'opponent') +
        ' · ' + fmtCoins(mine) + ' — ' + fmtCoins(theirs);
  }
  bar.innerHTML = '<div>' + escapeHtml(label) + '</div>' +
    '<div class="live-battle-track"><div class="live-battle-fill" style="width:' +
    Math.round(mine/total*100) + '%"></div></div>';
  bar.classList.remove('hidden');
  // Host ko invite aaya ho to Accept/Reject banner
  const banner = $('liveInviteBanner');
  if (liveIsHost && b.status === 'invited' && b.invitedBy !== myUserId() && !banner.dataset.guestBanner) {
    banner.innerHTML = '⚔️ ' + escapeHtml(t('battleInvite')) +
      ' <button type="button" data-battle-accept="1">' + escapeHtml(t('accept')) + '</button>' +
      ' <button type="button" data-battle-reject="1">' + escapeHtml(t('reject')) + '</button>';
    banner.classList.remove('hidden');
  } else if (!banner.dataset.guestBanner) { banner.classList.add('hidden'); banner.innerHTML = ''; }
}
function liveFanBadge(fan) {
  if (!fan) return '';
  return '<span class="live-fan-badge">💎 ' + (fan.points || 0) + ' · Lv.' + (fan.level || 1) + '</span>';
}
function monitorLiveSpeaking(tile, stream) {
  if (!tile || !stream || !stream.getAudioTracks || !stream.getAudioTracks().length) return;
  if (tile._speakStream === stream) return;
  tile._speakStream = stream;
  try {
    liveSpeakCtx = liveSpeakCtx || new (window.AudioContext || window.webkitAudioContext)();
    const source = liveSpeakCtx.createMediaStreamSource(stream);
    const analyser = liveSpeakCtx.createAnalyser(); analyser.fftSize = 256;
    source.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);
    clearInterval(tile._speakTimer);
    tile._speakTimer = setInterval(() => {
      if (!document.body.contains(tile)) { clearInterval(tile._speakTimer); return; }
      analyser.getByteTimeDomainData(data);
      let sum = 0; for (const v of data) sum += (v - 128) * (v - 128);
      const rms = Math.sqrt(sum / data.length);
      tile.classList.toggle('speaking', rms > 9);
    }, 180);
  } catch {}
}
function liveTileInner(person, isHostTile) {
  const name = person.name || person.username || 'HARIZA';
  const initial = escapeHtml(name.trim().charAt(0).toUpperCase() || 'H');
  const pic = person.profilePicUrl || '';
  return (pic ? '<img class="live-tile-blur" src="' + escapeHtml(pic) + '" alt="">' : '') +
    '<video autoplay playsinline' + (isHostTile || person.userId === myUserId() ? ' muted' : '') + '></video>' +
    '<div class="live-guest-initial">' + (pic
      ? '<img class="live-tile-avatar" src="' + escapeHtml(pic) + '" alt="">' : initial) + '</div>' +
    (isHostTile ? '<span class="live-host-label">' + escapeHtml(t('guestSeatHost')) + '</span>' : '') +
    '<span class="live-tile-points"></span>' +
    '<span class="live-guest-name"></span>' +
    '<span class="live-tile-mic"></span>' +
    '<em class="live-guest-status"></em>';
}

function renderFanClubPanel(data) {
  const panel = $('liveFanClubPanel'); if (!panel) return;
  const fan = data.myFan || { points:0, level:1, nextLevelPoints:50, progress:0 };
  const taskKeys = { checkin:'taskCheckin', hearts:'taskHearts', gift:'taskGift', comment:'taskComment', watch:'taskWatch' };
  const tasks = (data.myFanTasks || []).map(task =>
    '<div class="live-fan-task"><div><strong>' + escapeHtml(t(taskKeys[task.id] || task.id)) + '</strong>' +
    '<small>' + task.progress + '/' + task.target + ' · +' + task.points + ' 💎</small></div>' +
    (task.claimed ? '<button type="button" disabled>' + escapeHtml(t('claimedWord')) + '</button>'
      : '<button type="button" data-fan-claim="' + task.id + '"' + (task.claimable ? '' : ' disabled') + '>' +
        escapeHtml(t('claimWord')) + '</button>') + '</div>').join('');
  const members = (data.fanClubMembers || []).map((m, i) =>
    '<div class="live-fan-member"><span class="live-fan-rank">' + (i + 1) + '</span>' +
    (m.profilePicUrl ? '<img src="' + escapeHtml(m.profilePicUrl) + '" alt="">'
      : '<span class="live-fan-initial">' + escapeHtml((m.name || 'H')[0].toUpperCase()) + '</span>') +
    '<div><strong>' + escapeHtml(m.name || m.username) + (m.verified ? ' ☑️' : '') + '</strong>' +
    '<small>@' + escapeHtml(m.username) + ' · Lv.' + m.fan.level + ' · ' + m.fan.points + ' 💎</small></div>' +
    (m.isMe ? '' : '<button type="button" data-fan-add="' + escapeHtml(m.id) + '"' +
      (m.followedByMe ? ' disabled' : '') + '>' +
      escapeHtml(m.followedByMe ? t('following') : '+ ' + t('addWord')) + '</button>') + '</div>').join('');
  panel.innerHTML = '<div class="live-fan-head"><strong>' + escapeHtml(t('fanClubTitle')) + '</strong>' +
    '<span>' + (data.fanClubCount || 0) + ' ' + escapeHtml(t('membersWord')) + '</span>' +
    '<button type="button" id="liveFanPanelClose">×</button></div>' +
    '<div class="live-fan-level"><strong>Lv.' + fan.level + '</strong><span>' + fan.points +
    (fan.nextLevelPoints ? '/' + fan.nextLevelPoints : '') + '</span></div>' +
    '<div class="live-fan-track"><div class="live-fan-fill" style="width:' + (fan.progress || 0) + '%"></div></div>' +
    (data.myFanClub
      ? '<h4>' + escapeHtml(t('dailyTasks')) + '</h4>' + tasks
      : '<button type="button" class="live-fan-join-big" data-fan-join="1">' + escapeHtml(t('fanClubJoin')) + '</button>') +
    '<h4>' + escapeHtml(t('topMembers')) + '</h4>' + (members || '<p class="empty">—</p>');
  const close = $('liveFanPanelClose');
  if (close) close.onclick = () => panel.classList.add('hidden');
}
function renderGuests(data) {
  const grid = $('liveGuestGrid');
  const seats = (data.guests || []).filter(g => ['invited','accepted'].includes(g.status));
  const existing = {};
  grid.querySelectorAll('[data-guest-tile]').forEach(el => { existing[el.dataset.guestTile] = el; });
  const keep = new Set();
  grid.classList.add('live-grid-mode');
  // Muhammad's rule: host alone = full-screen camera (TikTok style).
  // As soon as a guest is invited/accepted, host + members show in the
  // grid; when the last guest leaves, it returns to full screen. The
  // same host tile/video element is kept, so the stream never reloads.
  const soloLive = seats.length === 0;
  grid.classList.toggle('live-solo-mode', soloLive);
  grid.classList.toggle('live-multi-mode', !soloLive);
  const liveStage = document.querySelector('.live-watch-stage');
  if (liveStage) {
    liveStage.classList.toggle('live-solo-mode', soloLive);
    liveStage.classList.toggle('live-multi-mode', !soloLive);
  }
  // TikTok-style grid: big host tile top-left, first guest beside it,
  // remaining guests in rows of 4 below, empty + Request seat at the end.
  let hostTile = grid.querySelector('[data-host-seat]');
  if (!hostTile) {
    hostTile = document.createElement('div');
    hostTile.dataset.hostSeat = '1';
    grid.prepend(hostTile);
  }
  hostTile.className = 'live-guest-tile live-host-seat live-tile-big' +
    (hostTile.classList.contains('speaking') ? ' speaking' : '');
  const hostPerson = data.host || { username:'', name:'HARIZA' };
  if (!hostTile.querySelector('video')) hostTile.innerHTML = liveTileInner(hostPerson, true);
  hostTile.querySelector('.live-guest-name').textContent = hostPerson.name || ('@' + hostPerson.username);
  hostTile.querySelector('.live-tile-points').innerHTML = '💎 ' + formatCompactCount(data.hearts || 0);
  const hostMedia = (liveMediaStates || {})[data.hostId] || {};
  hostTile.querySelector('.live-tile-mic').textContent = hostMedia.micOn === false ? '🔇' : '🎤';
  hostTile.querySelector('.live-guest-status').textContent = '👑 ' + t('guestSeatHost');
  const hostVideo = hostTile.querySelector('video');
  const hostStream = liveIsHost ? cameraStream
    : (liveRemoteStreams[liveHostId] || ($('liveRemote') && $('liveRemote').srcObject));
  if (liveIsHost) syncHostRoomVideo();
  if (hostVideo && hostStream && hostVideo.srcObject !== hostStream) hostVideo.srcObject = hostStream;
  if (hostVideo && hostStream) hostVideo.play().catch(() => {});
  hostTile.classList.toggle('has-stream', !!hostStream && hostMedia.cameraOn !== false);
  monitorLiveSpeaking(hostTile, hostStream);
  seats.forEach((g, idx) => {
    keep.add(g.userId);
    let tile = existing[g.userId];
    if (!tile) {
      tile = document.createElement('div');
      tile.dataset.guestTile = g.userId;
      tile.innerHTML = liveTileInner(g, false) +
        (liveIsHost ? '<button type="button" class="live-tile-remove" data-guest-remove="' + escapeHtml(g.userId) + '">×</button>' : '');
      grid.appendChild(tile);
    }
    tile.className = 'live-guest-tile' + (idx === 0 ? ' live-tile-big' : '') +
      (tile.classList.contains('speaking') ? ' speaking' : '') +
      (tile.classList.contains('has-stream') ? ' has-stream' : '');
    tile.dataset.guestStatus = g.status;
    const hasStream = g.userId === myUserId() ? !!cameraStream : !!liveRemoteStreams[g.userId];
    const media = (liveMediaStates || {})[g.userId] || {};
    tile.classList.toggle('has-stream', hasStream && media.cameraOn !== false && g.mode !== 'audio');
    tile.classList.toggle('is-invited', g.status === 'invited');
    tile.querySelector('.live-guest-name').textContent = g.name || ('@' + g.username);
    tile.querySelector('.live-tile-points').innerHTML = g.fan
      ? '💎 ' + formatCompactCount(g.fan.points || 0) + ' · Lv.' + (g.fan.level || 1) : '';
    tile.querySelector('.live-tile-mic').textContent =
      (g.mode === 'audio' || media.micOn === false) ? '🔇' : '🎤';
    const status = tile.querySelector('.live-guest-status');
    const peerState = livePeerStates[g.userId];
    if (status) status.textContent = g.status === 'invited' ? t('guestWaiting')
      : hasStream ? t('guestOnMic')
      : (peerState === 'disconnected' || peerState === 'failed') ? t('guestReconnecting')
      : t('guestConnecting');
    attachGuestStream(g.userId);
    monitorLiveSpeaking(tile, g.userId === myUserId() ? cameraStream : liveRemoteStreams[g.userId]);
  });
  Object.entries(existing).forEach(([uid, el]) => { if (!keep.has(uid)) el.remove(); });
  // Empty seat: + Request (viewer only, seats available)
  let reqTile = grid.querySelector('[data-request-seat]');
  const mineSeat = (data.guests || []).find(g => g.userId === myUserId() &&
    ['requested','invited','accepted'].includes(g.status));
  // Solo full screen has no empty seat tile; viewers request via the
  // bottom Guests button. The + Request seat appears inside the grid.
  const showRequest = !soloLive && !liveIsHost && !mineSeat && seats.length < 8;
  if (showRequest) {
    if (!reqTile) {
      reqTile = document.createElement('button');
      reqTile.type = 'button'; reqTile.dataset.requestSeat = '1';
      reqTile.innerHTML = '<span class="live-request-plus">+</span><span></span>';
      reqTile.onclick = () => { const b = $('liveGuestRequestBtn'); if (b) b.click(); };
      grid.appendChild(reqTile);
    }
    reqTile.className = 'live-guest-tile live-request-seat' + (seats.length === 0 ? ' live-tile-big' : '');
    reqTile.querySelector('span:last-child').textContent = t('requestSeat');
    grid.appendChild(reqTile); // keep last
  } else if (reqTile) reqTile.remove();
  grid.classList.remove('hidden');
  if (liveIsHost) {
    const reqs = (data.guests || []).filter(g => g.status === 'requested');
    $('liveGuestRequests').innerHTML = reqs.map(g =>
      '<div>@' + escapeHtml(g.username) + ' · ' + escapeHtml(t('joinAsGuest')) +
      ' <button type="button" data-guest-accept="' + escapeHtml(g.userId) + '">' + escapeHtml(t('accept')) + '</button>' +
      ' <button type="button" data-guest-reject="' + escapeHtml(g.userId) + '">' + escapeHtml(t('reject')) + '</button></div>').join('');
    const sel = $('liveViewerSelect');
    const current = sel.value;
    sel.innerHTML = (data.viewersList || []).map(v =>
      '<option value="' + escapeHtml(v.id) + '">@' + escapeHtml(v.username) + '</option>').join('');
    if (current) sel.value = current;
  }
  const mine = (data.guests || []).find(g => g.userId === myUserId());
  const banner = $('liveInviteBanner');
  if (!liveIsHost && mine && mine.status === 'invited') {
    if (banner.dataset.guestBanner !== 'invited') {
      banner.dataset.guestBanner = 'invited';
      banner.innerHTML = '🎙️ ' + escapeHtml(t('guestInvite')) +
        ' <button type="button" data-guest-join="1">' + escapeHtml(t('accept')) + '</button>' +
        ' <button type="button" data-guest-decline="1">' + escapeHtml(t('reject')) + '</button>';
    }
    banner.classList.remove('hidden');
  } else if (!liveIsHost && mine && mine.status === 'accepted' && !liveIsGuest) {
    if (banner.dataset.guestBanner !== 'accepted') {
      banner.dataset.guestBanner = 'accepted';
      banner.innerHTML = '🎙️ ' + escapeHtml(t('guestAccepted')) +
        ' <button type="button" data-guest-join-live="1">' + escapeHtml(t('guestJoinMic')) + '</button>' +
        ' <button type="button" data-guest-decline="1">' + escapeHtml(t('leaveGuest')) + '</button>';
    }
    banner.classList.remove('hidden');
    const autoKey = currentLiveId + ':' + (mine.acceptedAt || mine.createdAt || '');
    if (!liveGuestStarting && !liveGuestAutoTried.has(autoKey)) {
      liveGuestAutoTried.add(autoKey);
      becomeGuest(mine.mode || $('liveGuestMode').value);
    }
  } else if (banner.dataset.guestBanner) {
    delete banner.dataset.guestBanner; banner.classList.add('hidden'); banner.innerHTML = '';
  }
  const reqBtn = $('liveGuestRequestBtn');
  if (mine && mine.status === 'accepted' && liveIsGuest) reqBtn.textContent = t('leaveGuest');
  else if (mine && mine.status === 'accepted') reqBtn.textContent = t('guestJoinMic');
  else if (mine && mine.status === 'requested') reqBtn.textContent = t('guestRequestSent');
  else reqBtn.textContent = t('joinAsGuest');
  if (liveIsGuest) {
    const viewerIds = new Set((data.viewersList || []).map(v => v.id));
    for (const uid of [...liveGuestOffered]) {
      if (!viewerIds.has(uid)) liveGuestOffered.delete(uid);
    }
    for (const v of data.viewersList || []) {
      if (v.id !== myUserId() && !liveGuestOffered.has(v.id)) {
        liveGuestOffered.add(v.id);
        const peer = makePeer(v.id, false);
        addLocalTracksToPeer(peer);
      }
    }
  }
}
function renderPoll(data) {
  const box = $('livePollBox'); const poll = data.poll;
  if (!poll) { box.classList.add('hidden'); box.innerHTML = ''; return; }
  const total = poll.options.reduce((a,o) => a + o.votes, 0);
  box.innerHTML = '<strong>📊 ' + escapeHtml(poll.question) + '</strong>' + poll.options.map((o,i) =>
    '<button type="button" data-poll-vote="' + i + '"' + (poll.active ? '' : ' disabled') + '>' +
    escapeHtml(o.text) + ' · ' + o.votes + ' (' + (total ? Math.round(o.votes/total*100) : 0) + '%)' +
    (o.voted ? ' ✓' : '') + '</button>').join('');
  box.classList.remove('hidden');
}
async function loadLiveSongs() {
  try {
    const data = await api('/api/songs');
    liveSongs = data.songs || [];
    const opts = '<option value="">' + escapeHtml(t('noSong')) + '</option>' + liveSongs.map(s =>
      '<option value="' + escapeHtml(s.postId) + '">' + escapeHtml(s.title) + '</option>').join('');
    $('liveSongSelect').innerHTML = opts;
    $('liveSongSelectLive').innerHTML = opts;
  } catch {}
}
function selectedLiveSong() {
  const id = ($('liveSongSelectLive').value || $('liveSongSelect').value || '');
  return liveSongs.find(s => s.postId === id) || null;
}
async function playLiveSong() {
  const song = liveMyAudio || selectedLiveSong(); if (!song) return;
  const audio = $('liveSongAudio');
  if (audio.dataset.songId !== song.postId) { audio.src = song.audioUrl; audio.dataset.songId = song.postId; }
  try {
    if (!liveSongCtx) {
      liveSongCtx = new (window.AudioContext || window.webkitAudioContext)();
      const source = liveSongCtx.createMediaElementSource(audio);
      liveSongGain = liveSongCtx.createGain();
      const dest = liveSongCtx.createMediaStreamDestination();
      liveSongStream = dest.stream;
      source.connect(liveSongGain); liveSongGain.connect(liveSongCtx.destination); liveSongGain.connect(dest);
    }
    await liveSongCtx.resume();
    liveSongGain.gain.value = Number($('liveSongVolumeLive').value || 60) / 100;
    await audio.play();
    // Maujooda viewers ke peers mein song track add (renegotiation auto)
    Object.values(livePeers).forEach(peer => {
      liveSongStream.getAudioTracks().forEach(tr => {
        if (!peer.getSenders().some(s => s.track === tr)) peer.addTrack(tr, liveSongStream);
      });
    });
    $('liveSongPlayBtn').textContent = t('pauseSong');
    if (currentLiveId && liveIsHost) patchLiveSettings({ song: { songId: song.postId, title: song.title, playing: true } });
  } catch (err) { $('liveStatus').textContent = err.message; }
}
function pauseLiveSong() {
  $('liveSongAudio').pause();
  $('liveSongPlayBtn').textContent = t('playSong');
  const song = selectedLiveSong();
  if (currentLiveId && liveIsHost && song) {
    patchLiveSettings({ song: { songId: song.postId, title: song.title, playing: false } });
  }
}
function startLiveReplay() {
  liveReplayChunks = [];
  try {
    if (!cameraStream || typeof MediaRecorder === 'undefined') return;
    liveReplayRecorder = new MediaRecorder(cameraStream);
    liveReplayRecorder.ondataavailable = e => { if (e.data.size) liveReplayChunks.push(e.data); };
    liveReplayRecorder.start(1000);
  } catch { liveReplayRecorder = null; }
}
function stopLiveReplay() {
  if (!liveReplayRecorder) return;
  const rec = liveReplayRecorder; liveReplayRecorder = null;
  rec.onstop = () => {
    if (!liveReplayChunks.length) return;
    const blob = new Blob(liveReplayChunks, { type: rec.mimeType || 'video/webm' });
    const url = URL.createObjectURL(blob);
    $('liveSummary').innerHTML += '<p><a href="' + url + '" download="hariza-live-replay.webm">⬇ ' +
      escapeHtml(t('downloadReplay')) + '</a></p>';
    $('liveSummary').classList.remove('hidden');
  };
  try { rec.stop(); } catch {}
}
function shareCurrentLive() {
  if ($('liveSharePanel') && !$('liveSharePanel').classList.contains('hidden')) {
    closeLiveSheets(); return;
  }
  openLiveSharePanel();
}
async function loadSchedules() {
  try {
    const data = await api('/api/live-schedules');
    $('liveSchedules').innerHTML = data.schedules.length ? data.schedules.map(s =>
      '<div class="card"><strong>🗓️ ' + escapeHtml(s.title) + '</strong>' +
      '<div class="muted">@' + escapeHtml(s.host ? s.host.username : '') + ' · ' +
      escapeHtml(new Date(s.startsAt).toLocaleString()) + ' · ' + escapeHtml(liveTopicLabel(s.topic)) + '</div>' +
      '<button class="primary" type="button" data-remind-live="' + escapeHtml(s.id) + '">' +
      escapeHtml(t('remindMe')) + '</button></div>').join('')
      : '<p class="empty">' + escapeHtml(t('noLive')) + '</p>';
    document.querySelectorAll('[data-remind-live]').forEach(btn => {
      btn.onclick = async () => {
        try { await api('/api/live-schedule/' + btn.dataset.remindLive + '/remind', { method:'POST', body:{} });
          btn.textContent = '✓ ' + t('remindMe'); } catch {}
      };
    });
  } catch {}
}

function renderLiveState(data) {
  if (!data) return;
  lastLiveState = data;
  if (data.hostId) liveHostId = data.hostId;
  renderLiveIdentity(data);
  if ($('liveRailCommentCount')) $('liveRailCommentCount').textContent = formatCompactCount((data.comments || []).length);
  renderBattle(data); renderGuests(data); renderPoll(data); renderFanClubPanel(data);
  $('liveTopViewers').innerHTML = (data.topViewers || []).length
    ? '<strong>👑 ' + escapeHtml(t('topViewers')) + ':</strong> ' +
      data.topViewers.slice(0,5).map(v => '@' + escapeHtml(v.username || '')).join(' · ') : '';
  $('liveNowPlaying').textContent = data.song && data.song.playing
    ? t('nowPlaying') + ': ' + data.song.title : '';
  if (liveIsHost && document.activeElement !== $('liveKeywordFilter')) {
    $('liveKeywordFilter').value = (data.keywordFilter || []).join(', ');
  }
  if (liveIsHost) {
    const qs = (data.comments || []).filter(c => c.question);
    $('liveQuestions').innerHTML = qs.length
      ? '<strong>❓ ' + escapeHtml(t('questions')) + '</strong>' + qs.slice(-10).map(c =>
        '<div>@' + escapeHtml(c.username) + ' ' + escapeHtml(c.text) +
        ' <button type="button" data-live-pin="' + escapeHtml(c.id) + '">' + escapeHtml(t('pin')) + '</button></div>').join('')
      : '';
  }
  if (data.title) $('liveWatchTitle').textContent = '🔴 ' + data.title;
  if ($('liveTopViewersCount')) $('liveTopViewersCount').textContent = formatCompactCount(data.viewers || 0);
  $('liveWatchMeta').textContent = '👁 ' + formatCompactCount(data.viewers || 0) + ' ' + t('viewers') + ' · ❤️ ' + formatCompactCount(data.hearts || 0) +
    (data.topic ? ' · ' + liveTopicLabel(data.topic) : '') +
    (data.audience === 'followers' ? ' · 🔒 ' + t('followersOnly') : '');
  liveGiftsOn = data.giftsOn !== false;
  $('liveGiftBtn').classList.toggle('hidden', !liveGiftsOn);
  $('liveGiftTopBtn').classList.toggle('hidden', !liveGiftsOn);
  if ($('liveRailGiftBtn')) $('liveRailGiftBtn').classList.toggle('hidden', !liveGiftsOn);
  if (!liveGiftsOn) $('liveGifts').classList.add('hidden');
  if (liveIsHost) {
    if (data.topic) $('liveSetTopic').value = data.topic;
    if (data.audience) $('liveSetAudience').value = data.audience;
    $('liveSetGifts').checked = liveGiftsOn;
  }
  updateLiveTapCount((data.hearts || 0) + livePendingTaps);
  if (Array.isArray(data.tapEvents)) {
    for (const ev of data.tapEvents) {
      if (!liveSeenTapEvents.has(ev.id)) {
        liveSeenTapEvents.add(ev.id);
        if (liveTapEventsPrimed && ev.userId !== myUserId()) {
          const n = Math.min(12, Math.max(1, Number(ev.count) || 1));
          for (let i = 0; i < n; i++) setTimeout(() => spawnLiveTapIcon(ev.icon), i * 90);
        }
      }
    }
    liveTapEventsPrimed = true;
  } else if (data.hearts > liveLastHearts && liveLastHearts > 0) spawnLiveHeart();
  liveLastHearts = data.hearts || 0;
  if (data.mediaStates) { liveMediaStates = data.mediaStates; renderLiveMediaBadges(); }
  updateLiveMediaButtons();
  liveCommentsOn = data.commentsOn !== false;
  $('liveCommentsToggleBtn').textContent = liveCommentsOn ? t('commentsOff') : t('commentsOn');
  $('liveGoalBar').textContent = data.giftGoal
    ? '🎯 ' + t('goal') + ': ' + fmtCoins(data.goalProgress || 0) + ' / ' + fmtCoins(data.giftGoal) + ' ' + t('coinsWord') : '';
  const goalBox = $('liveGoalProgress');
  if (goalBox) {
    if (data.giftGoal) {
      const pct = Math.min(100, Math.round((data.goalProgress || 0) / data.giftGoal * 100));
      goalBox.innerHTML = '<span>🎯 ' + escapeHtml(t('liveGoal')) + ' ' +
        fmtCoins(data.goalProgress || 0) + '/' + fmtCoins(data.giftGoal) + ' · ' + pct + '%</span>' +
        '<div class="live-goal-track"><div class="live-goal-fill" style="width:' + pct + '%"></div></div>';
      goalBox.classList.remove('hidden');
    } else goalBox.classList.add('hidden');
  }
  const fanBtn = $('liveFanClubBtn');
  if (fanBtn) {
    fanBtn.classList.toggle('hidden', liveIsHost);
    fanBtn.textContent = data.myFanClub ? t('fanClubJoined') + ' · ' + (data.fanClubCount || 0)
      : t('fanClubJoin');
    fanBtn.classList.toggle('joined', !!data.myFanClub);
  }
  if (data.myFan && !liveIsHost) {
    if (liveMyFanLevel && data.myFan.level > liveMyFanLevel) {
      const toast = $('liveLevelUp');
      if (toast) {
        toast.textContent = t('levelUp').replace('{n}', data.myFan.level);
        toast.classList.remove('hidden', 'live-level-pop'); void toast.offsetWidth;
        toast.classList.add('live-level-pop');
        clearTimeout(toast._timer);
        toast._timer = setTimeout(() => toast.classList.add('hidden'), 3600);
      }
    }
    liveMyFanLevel = data.myFan.level;
  }
  $('liveTopGifters').innerHTML = (data.topGifters || []).length
    ? '<strong>🏆 ' + escapeHtml(t('topGifters')) + ':</strong> ' +
      data.topGifters.map(g => '@' + escapeHtml(g.username) + ' (' + fmtCoins(g.coins) + ')').join(' · ') : '';
  const pinned = data.pinnedComment;
  $('livePinned').classList.toggle('hidden', !pinned);
  if (pinned) $('livePinned').innerHTML = escapeHtml(t('pinned')) + ' <strong>@' +
    escapeHtml(pinned.username) + '</strong> ' + escapeHtml(pinned.text) +
    ((liveIsHost || data.isModerator) ? ' <button type="button" data-live-unpin="1">' + escapeHtml(t('unpin')) + '</button>' : '');
  const topGifterName = (data.topGifters || [])[0] ? data.topGifters[0].username : '';
  const canMod = liveIsHost || data.isModerator;
  $('liveComments').innerHTML = (data.comments || []).map(c =>
    '<p>' + liveFanBadge((data.fanLevels || {})[c.userId]) +
    ' <strong>@' + escapeHtml(c.username) + '</strong>' +
    (c.username === topGifterName ? ' 👑' : '') +
    ((data.moderators || []).includes(c.userId) ? ' 🛡️' : '') +
    (c.question ? ' ❓' : '') + ' ' + escapeHtml(c.text) +
    (canMod ? ' <button type="button" data-live-pin="' + escapeHtml(c.id) + '">' + escapeHtml(t('pin')) + '</button>' +
      ' <button type="button" data-live-mute="' + escapeHtml(c.userId) + '">' + escapeHtml(t('muteViewer')) + '</button>' +
      ' <button type="button" data-live-block="' + escapeHtml(c.userId) + '">' + escapeHtml(t('blockViewer')) + '</button>' : '') +
    '</p>').join('');
  $('liveComments').scrollTop = $('liveComments').scrollHeight;
  for (const gift of data.gifts || []) {
    if (!liveSeenGifts.has(gift.id)) {
      const firstLoad = liveSeenGifts.size === 0 && (data.gifts || []).length > 1;
      liveSeenGifts.add(gift.id);
      if (!firstLoad) showGiftAnim(gift);
    }
  }
  if (data.summary) showLiveSummary(data.summary);
}
function showLiveSummary(summary) {
  if (!summary) return;
  const mins = Math.floor(summary.durationSeconds / 60), secs = summary.durationSeconds % 60;
  $('liveSummary').innerHTML = '<h3>🔴 ' + escapeHtml(t('liveSummary')) + '</h3>' +
    '<p>' + escapeHtml(t('duration')) + ': ' + mins + 'm ' + secs + 's</p>' +
    '<p>' + escapeHtml(t('totalViewers')) + ': ' + summary.totalViewers + ' · ' +
    escapeHtml(t('peakViewers')) + ': ' + summary.peakViewers + '</p>' +
    '<p>❤️ ' + escapeHtml(t('heartsWord')) + ': ' + summary.hearts + ' · 🎁 ' +
    escapeHtml(t('giftsWord')) + ': ' + summary.gifts + '</p>' +
    '<p>🪙 ' + escapeHtml(t('coinsEarned')) + ': ' + fmtCoins(summary.coinsEarned) + ' · 💎 ' +
    escapeHtml(t('diamondsEarned')) + ': ' + fmtCoins(summary.diamondsEarned) + '</p>' +
    (summary.battle ? '<p>⚔️ ' + escapeHtml(t('match')) + ': ' +
      Object.values(summary.battle.scores || {}).map(fmtCoins).join(' — ') + ' · ' +
      (summary.battle.winnerHostId === 'draw' ? escapeHtml(t('draw'))
        : '🏆 ' + escapeHtml(t('winner'))) + '</p>' : '');
  $('liveSummary').classList.remove('hidden');
}
function pollLive() {
  clearInterval(livePollTimer);
  livePollTimer = setInterval(async () => {
    if (!currentLiveId) return;
    try {
      const data = await api('/api/live/' + currentLiveId + '/signals/' + encodeURIComponent(liveSince));
      for (const signal of data.signals) {
        if (Number(signal.seq)) liveSince = String(signal.seq);
        else if (signal.createdAt) liveSince = signal.createdAt;
        try { await handleLiveSignal(signal); } catch {}
      }
      if (Number(data.signalSeq) && Number(liveSince) < Number(data.signalSeq) &&
          !(data.signals || []).length) liveSince = String(data.signalSeq);
      renderLiveState(data);
      if (!data.active) {
        $('liveStatus').textContent = t('liveEnded');
        if (!liveIsHost && currentLiveId) {
          clearInterval(livePollTimer);
          Object.values(livePeers).forEach(peer => peer.close());
          livePeers = {}; currentLiveId = '';
          exitLiveRoom(true);
          if ($('liveRemote')) $('liveRemote').srcObject = null;
          loadLives();
        }
      }
    } catch {}
  }, 1500);
}
let liveListSyncTimer = null;
function startLiveListSync() {
  clearInterval(liveListSyncTimer);
  liveListSyncTimer = setInterval(() => {
    if (!token || currentLiveId) return;
    const page = $('page-live');
    if (page && !page.classList.contains('hidden')) loadLives();
  }, 15000);
}
async function loadLives() {
  startLiveListSync();
  try {
    const data = await api('/api/live');
    data.lives = (data.lives || []).filter(l => l.active);
    $('liveList').innerHTML = data.lives.length
      ? data.lives.map(live => `<div class="card"><strong>🔴 ${escapeHtml(live.title)}</strong>
          <div class="muted">@${escapeHtml(live.host ? live.host.username : '')} · ${live.viewers} ${t('viewers')} · ❤️ ${live.hearts} · ${escapeHtml(liveTopicLabel(live.topic))}${live.audience === 'followers' ? ' · 🔒 ' + escapeHtml(t('followersOnly')) : ''}</div>
          <button class="primary" type="button" data-watch-live="${escapeHtml(live.id)}">${t('watchLive')}</button></div>`).join('')
      : '<p class="empty">' + t('noLive') + '</p>';
    document.querySelectorAll('[data-watch-live]').forEach(btn => {
      btn.onclick = () => watchLive(btn.dataset.watchLive);
    });
    const oppSel = $('liveBattleOpponent');
    if (oppSel) {
      const cur = oppSel.value;
      oppSel.innerHTML = data.lives.filter(l => l.id !== currentLiveId).map(l =>
        '<option value="' + escapeHtml(l.id) + '">@' + escapeHtml(l.host ? l.host.username : '') +
        ' · ' + escapeHtml(l.title) + '</option>').join('');
      if (cur) oppSel.value = cur;
    }
    loadSchedules();
  } catch {}
}
function setLiveCoinBalance(coins) {
  liveCoinBalance = Number(coins) || 0;
  setCoinBalances(liveCoinBalance);
  const bal = $('liveGiftBalance');
  if (bal) {
    bal.textContent = '🪙 ' + t('yourCoins') + ': ' + fmtCoins(liveCoinBalance);
    bal.title = fmtCoinsExact(liveCoinBalance) + ' ' + t('coinsWord');
  }
}
function giftPanelMsg(text) {
  const msg = $('liveGiftMsg'); if (msg) msg.textContent = text || '';
  $('liveWatchMsg').textContent = text || '';
}
async function loadGiftPanel(panelMsg = '') {
  try {
    const data = await api('/api/live/gifts');
    $('liveGifts').innerHTML =
      '<div class="live-gift-head"><strong>' + escapeHtml(t('gift')) + '</strong>' +
      '<span id="liveGiftBalance" class="live-gift-balance"></span>' +
      '<button type="button" class="live-gift-close" data-live-gift-close="1" aria-label="Close">×</button></div>' +
      '<p id="liveGiftMsg" class="live-gift-msg"></p>' +
      '<div class="live-gift-grid">' + data.gifts.map(g =>
        '<button type="button"' + (g.big ? ' class="live-gift-big-btn"' : '') +
        ' data-live-gift="' + escapeHtml(g.id) + '" data-gift-coins="' + g.coins +
        '" title="' + fmtCoinsExact(g.coins) + ' ' + escapeHtml(t('coinsWord')) +
        '" data-gift-name="' + escapeHtml(giftDisplayName(g)) + '">' +
        (g.big ? '<span class="live-gift-big-badge">🎁 ' + escapeHtml(t('bigGiftWord')) + '</span>' : '') +
        '<span class="live-gift-btn-icon">' + escapeHtml(g.icon) + '</span>' + escapeHtml(giftDisplayName(g)) +
        '<br>' + fmtCoins(g.coins) + ' ' + escapeHtml(t('coinsWord')) + '</button>').join('') + '</div>';
    setLiveCoinBalance(data.coins);
    if (panelMsg) giftPanelMsg(panelMsg);
    const closeBtn = document.querySelector('[data-live-gift-close]');
    if (closeBtn) closeBtn.onclick = () => $('liveGifts').classList.add('hidden');
    document.querySelectorAll('[data-live-gift]').forEach(btn => {
      btn.onclick = async () => {
        if (!currentLiveId) { giftPanelMsg(t('joinLiveFirst')); return; }
        if (liveIsHost) { giftPanelMsg(t('ownLiveGift')); return; }
        if (!liveGiftsOn) { giftPanelMsg(t('giftsOffMsg')); return; }
        const giftCoins = Number(btn.dataset.giftCoins || 0);
        if (liveCoinBalance < giftCoins) {
          giftPanelMsg(t('notEnoughCoins') + ' ' + fmtCoins(giftCoins) + ' ' +
            t('coinsWord') + ' · ' + t('yourCoins') + ': ' + fmtCoins(liveCoinBalance));
          return;
        }
        // Bara gift ghalti se tap na ho jaye, pehle confirm.
        if (giftCoins >= 1000 && !confirm(t('confirmBigGift')
          .replace('{name}', btn.dataset.giftName || '')
          .replace('{coins}', fmtCoinsExact(giftCoins)))) return;
        try {
          const sent = await api('/api/live/' + currentLiveId + '/gift',
            { method:'POST', body:{ giftId: btn.dataset.liveGift } });
          liveSeenGifts.add(sent.gift.id);
          setLiveCoinBalance(sent.coins);
          giftPanelMsg('');
          $('liveGifts').classList.add('hidden');
          showGiftAnim(sent.gift);
        } catch (err) { giftPanelMsg(err.message); }
      };
    });
  } catch (err) {
    // v122: panel khaali/dead na rahe — wajah aur dobara koshish wazeh dikhe.
    $('liveGifts').innerHTML =
      '<div class="live-gift-head"><strong>' + escapeHtml(t('gift')) + '</strong>' +
      '<button type="button" class="live-gift-close" data-live-gift-close="1" aria-label="Close">×</button></div>' +
      '<p id="liveGiftMsg" class="live-gift-msg">' + escapeHtml(panelMsg || err.message || '') + '</p>' +
      '<button type="button" class="live-gift-retry" data-live-gift-retry="1">' + escapeHtml(t('retryWord')) + '</button>';
    const closeBtn = document.querySelector('[data-live-gift-close]');
    if (closeBtn) closeBtn.onclick = () => $('liveGifts').classList.add('hidden');
    const retryBtn = document.querySelector('[data-live-gift-retry]');
    if (retryBtn) retryBtn.onclick = () => loadGiftPanel(panelMsg);
  }
}
function toggleLiveGiftPanel(panelMsg = '') {
  if (typeof panelMsg !== 'string') panelMsg = ''; // onclick event object message na bane
  const panel = $('liveGifts');
  const opening = panel.classList.contains('hidden');
  closeLiveSheets(opening ? 'gifts' : '');
  panel.classList.toggle('hidden', !opening);
  if (opening) loadGiftPanel(panelMsg);
  else if (panelMsg) { panel.classList.remove('hidden'); loadGiftPanel(panelMsg); }
}
async function watchLive(liveId) {
  currentLiveId = liveId; liveSince = '0'; livePeers = {};
  liveRemoteStreams = {}; livePendingIce = {}; liveGuestAutoTried = new Set(); livePeerStates = {}; liveAudioUnlocked = false;
  liveIsHost = false; liveIsGuest = false; liveGuestOffered = new Set();
  liveSeenGifts = new Set(); liveLastHearts = 0; liveSeenTapEvents = new Set(); liveTapEventsPrimed = false; livePendingTaps = 0; liveMediaStates = {}; liveHostFollow = { id:'', followedByMe:false, followRequested:false }; liveChatVisible = true; updateLiveTapCount(0);
  enterLiveRoom();
  $('liveSummary').classList.add('hidden');
  $('liveLeaveBtn').classList.remove('hidden');
  $('liveWatchTitle').textContent = t('live');
  try {
    const joined = await api('/api/live/' + liveId + '/join', { method:'POST', body:{} });
    if (joined.live && joined.live.active === false) throw new Error(t('liveEnded'));
    if (joined.live && Number(joined.live.signalSeq)) liveSince = String(joined.live.signalSeq);
    renderLiveState(joined.live);
  } catch (err) {
    const ended = /ended|not found/i.test(err.message || '');
    $('liveWatchMsg').textContent = ended ? t('liveEnded') : err.message;
    $('liveStatus').textContent = ended ? t('liveEnded') : $('liveStatus').textContent;
    if (ended) {
      currentLiveId = ''; liveIsHost = false;
      document.querySelectorAll('[data-live-card="' + liveId + '"]').forEach(c => c.remove());
      exitLiveRoom(false); loadLives();
      alert(t('liveEnded'));
      return;
    }
  }
  await sendLiveSignal('', 'join', {});
  loadGiftPanel();
  pollLive();
}
$('startCameraBtn').onclick = async () => {
  cameraFilter = $('liveFilter').value;
  try {
    await startCamera($('livePreview'));
    applyLiveMediaTracks(); syncHostRoomVideo(); updateLiveMediaButtons();
    $('liveStatus').textContent = cameraStatusText();
  } catch { $('liveStatus').textContent = t('cameraPermission'); }
};
$('liveFilter').onchange = e => {
  cameraFilter = e.target.value;
  $('livePreview').style.filter = FILTERS[cameraFilter];
  syncHostRoomVideo();
};
async function flipLiveCamera() {
  const oldAudioId = cameraStream && cameraStream.getAudioTracks()[0] && cameraStream.getAudioTracks()[0].id;
  const oldVideoId = cameraStream && cameraStream.getVideoTracks()[0] && cameraStream.getVideoTracks()[0].id;
  cameraFacing = cameraFacing === 'user' ? 'environment' : 'user';
  try {
    await startCamera($('livePreview'));
    applyLiveMediaTracks(); syncHostRoomVideo(); updateLiveMediaButtons();
    const newAudio = cameraStream.getAudioTracks()[0];
    const newVideo = cameraStream.getVideoTracks()[0];
    for (const peer of Object.values(livePeers)) {
      for (const sender of peer.getSenders()) {
        if (!sender.track) continue;
        if (sender.track.id === oldAudioId && newAudio) await sender.replaceTrack(newAudio).catch(() => {});
        if (sender.track.id === oldVideoId && newVideo) await sender.replaceTrack(newVideo).catch(() => {});
      }
    }
  } catch {}
}
$('flipLiveCameraBtn').onclick = flipLiveCamera;
$('goLiveBtn').onclick = async () => {
  try {
    if (!cameraStream) await startCamera($('livePreview'));
    const goal = Number($('liveGiftGoal').value || 0);
    const data = await api('/api/live', { method: 'POST',
      body: { title: $('liveTitle').value || 'HARIZA LIVE', giftGoal: goal > 0 ? goal : null,
        topic: $('liveTopic').value, audience: $('liveAudience').value,
        commentsOn: $('liveSetupComments').checked, giftsOn: $('liveSetupGifts').checked } });
    currentLiveId = data.live.id;
    liveSince = data.live.signalSeq ? String(data.live.signalSeq) : '0'; livePeers = {};
    liveRemoteStreams = {}; livePendingIce = {}; liveGuestAutoTried = new Set(); livePeerStates = {}; liveAudioUnlocked = false;
    liveIsHost = true; liveSeenGifts = new Set(); liveLastHearts = 0; liveSeenTapEvents = new Set(); liveTapEventsPrimed = false; livePendingTaps = 0; liveMediaStates = {}; liveHostFollow = { id:'', followedByMe:false, followRequested:false }; liveChatVisible = true; updateLiveTapCount(0);
    $('goLiveBtn').classList.add('hidden');
    $('endLiveBtn').classList.remove('hidden');
    $('liveHostTools').classList.remove('hidden');
    $('liveSetup').classList.add('hidden');
    enterLiveRoom();
    $('liveSummary').classList.add('hidden');
    $('liveLeaveBtn').classList.add('hidden');
    renderLiveState(data.live);
    applyLiveMediaTracks(); sendLiveMediaState();
    $('liveStatus').textContent = t('youAreLive');
    startLiveReplay();
    if ($('liveSongSelect').value) { $('liveSongSelectLive').value = $('liveSongSelect').value; playLiveSong(); }
    loadGiftPanel();
    pollLive(); loadLives();
  } catch (err) { $('liveStatus').textContent = err.message; }
};
$('endLiveBtn').onclick = async () => {
  let summary = null;
  try {
    const data = await api('/api/live/' + currentLiveId + '/end', { method: 'POST', body: {} });
    summary = data.summary;
  } catch {}
  stopLiveReplay(); pauseLiveSong();
  Object.values(livePeers).forEach(peer => peer.close());
  livePeers = {}; currentLiveId = ''; liveIsHost = false; liveIsGuest = false;
  clearInterval(livePollTimer); stopCamera();
  $('goLiveBtn').classList.remove('hidden');
  $('endLiveBtn').classList.add('hidden');
  $('liveHostTools').classList.add('hidden');
  closeLiveSetupPanel();
  $('liveGifts').classList.add('hidden'); $('liveSharePanel').classList.add('hidden');
  $('liveGiftBtn').classList.remove('hidden');
  $('liveGiftTopBtn').classList.remove('hidden');
  if ($('liveRailGiftBtn')) $('liveRailGiftBtn').classList.remove('hidden');
  $('liveStatus').textContent = t('liveEnded');
  exitLiveRoom(!!summary);
  if (summary) showLiveSummary(summary);
  if ($('liveRemote')) $('liveRemote').srcObject = null;
  loadLives();
};
$('liveLeaveBtn').onclick = async () => {
  await flushLiveTaps();
  try { await api('/api/live/' + currentLiveId + '/leave', { method:'POST', body:{} }); } catch {}
  Object.values(livePeers).forEach(peer => peer.close());
  livePeers = {}; currentLiveId = '';
  clearInterval(livePollTimer);
  exitLiveRoom(false);
  if ($('liveRemote')) $('liveRemote').srcObject = null;
  loadLives();
};
$('liveCommentForm').onsubmit = async e => {
  e.preventDefault();
  if (!currentLiveId) return;
  try {
    await api('/api/live/' + currentLiveId + '/comment', { method: 'POST', body: { text: $('liveCommentText').value, question: liveQuestionMode } });
    $('liveCommentText').value = '';
    if ($('liveEmojiPicker')) $('liveEmojiPicker').classList.add('hidden');
    liveQuestionMode = false; $('liveQuestionBtn').classList.remove('selected');
    $('liveWatchMsg').textContent = '';
  } catch (err) { $('liveWatchMsg').textContent = err.message; }
};
$('liveRailHeartBtn').onclick = () => tapLiveIcon();
document.querySelectorAll('[data-tap-icon]').forEach(btn => {
  btn.classList.toggle('selected', btn.dataset.tapIcon === liveTapIcon);
  btn.onclick = () => {
    liveTapIcon = btn.dataset.tapIcon;
    localStorage.setItem('hariza-live-tap-icon', liveTapIcon);
    document.querySelectorAll('[data-tap-icon]').forEach(x =>
      x.classList.toggle('selected', x === btn));
    updateLiveTapCount(liveLastHearts + livePendingTaps);
    closeLiveSheets();
  };
});
updateLiveTapCount(0);
const liveWatchStageEl = document.querySelector('.live-watch-stage');
if (liveWatchStageEl) liveWatchStageEl.addEventListener('click', e => {
  if (liveSheetOpen() && !e.target.closest('#liveGifts,#liveSharePanel,#liveMoreSheet,.live-side-rail,.live-top-actions,.live-bottom-actions')) {
    closeLiveSheets(); return;
  }
  if (e.target.closest('button,input,select,textarea,a,form,.live-watch-top,.live-side-rail,.live-watch-bottom,.live-comments,.live-gifts,.live-more-sheet,.live-share-panel,.live-poll-box,.live-invite-banner,.live-tap-row,.live-room-tap-count,.live-battle-bar')) return;
  // Grid taps do not send hearts, but solo full-screen taps do (TikTok).
  const tapGrid = e.target.closest('.live-guest-grid');
  if (tapGrid && !tapGrid.classList.contains('live-solo-mode')) return;
  tapLiveIcon(e.clientX, e.clientY);
});
$('liveHostMicBtn').onclick = toggleLiveMic;
$('liveGuestMicBtn').onclick = toggleLiveMic;
$('liveHostCameraBtn').onclick = toggleLiveCamera;
$('liveGuestCameraBtn').onclick = toggleLiveCamera;
$('liveShareCloseBtn').onclick = () => $('liveSharePanel').classList.add('hidden');
$('liveShareSearch').oninput = () => {
  clearTimeout(liveShareSearchTimer);
  liveShareSearchTimer = setTimeout(loadLiveShareFriends, 300);
};
$('liveShareSendBtn').onclick = async () => {
  if (!liveShareSelected.size) { $('liveShareMsg').textContent = t('selectFriend'); return; }
  try {
    await api('/api/live/' + currentLiveId + '/share',
      { method:'POST', body:{ userIds:[...liveShareSelected] } });
    $('liveShareMsg').textContent = t('liveShared');
    $('liveWatchMsg').textContent = t('liveShared');
    liveShareSelected = new Set();
    setTimeout(() => $('liveSharePanel').classList.add('hidden'), 700);
  } catch (err) { $('liveShareMsg').textContent = err.message; }
};
$('liveShareWhatsAppBtn').onclick = () => {
  const text = '🔴 HARIZA SOCIAL LIVE: ' + liveShareLink();
  window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
};
$('liveShareOutsideBtn').onclick = shareLiveOutside;
updateLiveMediaButtons();
$('liveRailCommentsBtn').onclick = () => {
  liveChatVisible = !liveChatVisible;
  if ($('liveChatOverlay')) $('liveChatOverlay').classList.toggle('hidden', !liveChatVisible);
  $('liveRailCommentsBtn').setAttribute('aria-pressed', String(liveChatVisible));
  if (liveChatVisible) $('liveCommentText').focus();
};
$('liveRailGiftBtn').onclick = toggleLiveGiftPanel;
$('liveRailShareBtn').onclick = shareCurrentLive;
$('liveRailMoreBtn').onclick = toggleLiveMoreSheet;
if ($('liveFanClubBtn')) $('liveFanClubBtn').onclick = async () => {
  if (!currentLiveId || liveIsHost) return;
  if (lastLiveState && lastLiveState.myFanClub) {
    $('liveFanClubPanel').classList.toggle('hidden'); return;
  }
  try {
    const data = await api('/api/live/' + currentLiveId + '/fan-club/join', { method:'POST', body:{} });
    $('liveWatchMsg').textContent = t('fanClubWelcome');
    if (lastLiveState) { lastLiveState.myFanClub = true; lastLiveState.fanClubCount = data.fanClubCount; renderLiveState(lastLiveState); }
  } catch (err) { $('liveWatchMsg').textContent = err.message; }
};
if ($('liveBottomGuestsBtn')) $('liveBottomGuestsBtn').onclick = () => {
  if (liveIsHost) { if ($('liveMoreSheet').classList.contains('hidden')) toggleLiveMoreSheet(); }
  else $('liveGuestRequestBtn').click();
};
if ($('liveBottomGiftBtn')) $('liveBottomGiftBtn').onclick = toggleLiveGiftPanel;
if ($('liveBottomShareBtn')) $('liveBottomShareBtn').onclick = shareCurrentLive;
let liveRoseSending = false;
if ($('liveBottomRoseBtn')) $('liveBottomRoseBtn').onclick = async () => {
  if (liveRoseSending) return;
  if (!currentLiveId) { toggleLiveGiftPanel(t('joinLiveFirst')); return; }
  if (liveIsHost) { toggleLiveGiftPanel(t('ownLiveGift')); return; }
  if (!liveGiftsOn) { toggleLiveGiftPanel(t('giftsOffMsg')); return; }
  if (liveCoinBalance < 1) {
    toggleLiveGiftPanel(t('notEnoughCoins') + ' ' + t('yourCoins') + ': ' + fmtCoins(liveCoinBalance));
    return;
  }
  liveRoseSending = true;
  try {
    const sent = await api('/api/live/' + currentLiveId + '/gift',
      { method:'POST', body:{ giftId:'rose' } });
    if (sent.gift) { liveSeenGifts.add(sent.gift.id); showGiftAnim(sent.gift); }
    if (sent.coins !== undefined) setLiveCoinBalance(sent.coins);
    giftPanelMsg('');
  } catch (err) { toggleLiveGiftPanel(err.message); }
  finally { liveRoseSending = false; }
};
if ($('liveWalletBtn')) $('liveWalletBtn').addEventListener('click', () => closeLiveSheets());
$('liveMoreCloseBtn').onclick = () => closeLiveSheets();
$('liveRailMicBtn').onclick = toggleLiveMic;
$('liveRailCameraBtn').onclick = toggleLiveCamera;
$('liveFlipRoomBtn').onclick = flipLiveCamera;
$('liveRoomCloseBtn').onclick = () => {
  if (liveIsHost) {
    if ($('liveMoreSheet').classList.contains('hidden')) toggleLiveMoreSheet();
    return;
  }
  $('liveLeaveBtn').click();
};
function closeLiveSetupPanel() {
  if ($('liveSetup')) $('liveSetup').classList.add('hidden');
  if ($('liveFilterRow')) $('liveFilterRow').classList.add('hidden');
  const btn = $('liveSetupToggleBtn');
  if (btn) btn.setAttribute('aria-expanded', 'false');
}
if ($('liveSetupToggleBtn')) $('liveSetupToggleBtn').onclick = () => {
  const opening = $('liveSetup').classList.contains('hidden');
  $('liveSetup').classList.toggle('hidden', !opening);
  $('liveFilterRow').classList.toggle('hidden', !opening);
  $('liveSetupToggleBtn').setAttribute('aria-expanded', String(opening));
};
if ($('liveSetupFilterBtn')) $('liveSetupFilterBtn').onclick = () => {
  const sel = $('liveFilter');
  sel.selectedIndex = (sel.selectedIndex + 1) % sel.options.length;
  sel.dispatchEvent(new Event('change'));
  $('liveStatus').textContent = t('liveFilter') + ': ' + sel.options[sel.selectedIndex].textContent;
};
$('liveSetupCloseBtn').onclick = () => {
  // v92: cross se pehle title/setup panel band ho, page back na jaye.
  if (!$('liveSetup').classList.contains('hidden')) { closeLiveSetupPanel(); return; }
  closeLiveSheets();
  const homeBtn = document.querySelector('[data-page="home"]');
  if (homeBtn) homeBtn.click();
};
$('liveFollowBtn').onclick = async () => {
  if (!liveHostFollow.id || liveHostFollow.id === myUserId()) return;
  try {
    const data = await api('/api/users/' + liveHostFollow.id + '/follow', { method:'POST', body:{} });
    liveHostFollow.followedByMe = !!data.user.followedByMe;
    liveHostFollow.followRequested = !!data.user.followRequested;
    if (lastLiveState) renderLiveIdentity(lastLiveState);
  } catch (err) { $('liveWatchMsg').textContent = err.message; }
};
$('liveEmojiBtn').onclick = () => {
  const picker = $('liveEmojiPicker');
  const opening = picker.classList.contains('hidden');
  picker.classList.toggle('hidden', !opening);
  $('liveEmojiBtn').setAttribute('aria-expanded', String(opening));
};
document.querySelectorAll('#liveEmojiPicker button').forEach(btn => {
  btn.onclick = () => {
    insertEmojiAtCursor($('liveCommentText'), btn.textContent);
    $('liveEmojiPicker').classList.add('hidden');
    $('liveEmojiBtn').setAttribute('aria-expanded', 'false');
  };
});
document.querySelectorAll('.live-more-group').forEach(group => {
  group.addEventListener('toggle', () => {
    if (!group.open) return;
    document.querySelectorAll('.live-more-group').forEach(other => {
      if (other !== group) other.open = false;
    });
  });
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeLiveSheets();
    if ($('liveEmojiPicker')) $('liveEmojiPicker').classList.add('hidden');
  }
});

$('liveQuestionBtn').onclick = () => {
  liveQuestionMode = !liveQuestionMode;
  $('liveQuestionBtn').classList.toggle('selected', liveQuestionMode);
  closeLiveSheets();
  liveChatVisible = true;
  if ($('liveChatOverlay')) $('liveChatOverlay').classList.remove('hidden');
  $('liveCommentText').focus();
};
$('liveShareTopBtn').onclick = shareCurrentLive;
$('liveBattleInviteBtn').onclick = async () => {
  const opp = $('liveBattleOpponent').value;
  if (!currentLiveId || !opp) { $('liveStatus').textContent = t('match') + ': —'; return; }
  try {
    const data = await api('/api/live/' + currentLiveId + '/battle/invite',
      { method:'POST', body:{ opponentLiveId: opp } });
    renderLiveState(data.live);
  } catch (err) { $('liveStatus').textContent = err.message; }
};
$('liveBattleEndBtn').onclick = async () => {
  try {
    const data = await api('/api/live/' + currentLiveId + '/battle/end', { method:'POST', body:{} });
    renderLiveState(data.live);
  } catch (err) { $('liveStatus').textContent = err.message; }
};
$('liveInviteGuestBtn').onclick = async () => {
  const sel = $('liveViewerSelect');
  const uid = sel.value; if (!uid) return;
  const label = sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].textContent : '';
  try {
    const data = await api('/api/live/' + currentLiveId + '/guest/invite',
      { method:'POST', body:{ userId: uid, mode:'video' } });
    renderLiveState(data.live);
    closeLiveSheets();
    $('liveWatchMsg').textContent = '🎙️ ' + label + ' ' + t('guestInvitedMsg');
    $('liveStatus').textContent = '🎙️ ' + label + ' ' + t('guestInvitedMsg');
  } catch (err) { $('liveStatus').textContent = err.message; $('liveWatchMsg').textContent = err.message; }
};
$('liveMakeModBtn').onclick = async () => {
  const uid = $('liveViewerSelect').value; if (!uid) return;
  try {
    const data = await api('/api/live/' + currentLiveId + '/moderator',
      { method:'POST', body:{ userId: uid } });
    renderLiveState(data.live);
  } catch (err) { $('liveStatus').textContent = err.message; }
};
$('liveKeywordSaveBtn').onclick = () =>
  patchLiveSettings({ keywordFilter: $('liveKeywordFilter').value });
$('livePollStartBtn').onclick = async () => {
  try {
    const data = await api('/api/live/' + currentLiveId + '/poll', { method:'POST',
      body:{ question: $('livePollQuestion').value, options: $('livePollOptions').value } });
    renderLiveState(data.live);
  } catch (err) { $('liveStatus').textContent = err.message; }
};
$('livePollEndBtn').onclick = async () => {
  try {
    const data = await api('/api/live/' + currentLiveId + '/poll/end', { method:'POST', body:{} });
    renderLiveState(data.live);
  } catch (err) { $('liveStatus').textContent = err.message; }
};
$('liveScheduleBtn').onclick = async () => {
  const at = $('liveScheduleAt').value;
  if (!at) { $('liveStatus').textContent = t('scheduleLive'); return; }
  try {
    await api('/api/live-schedule', { method:'POST', body:{
      title: $('liveTitle').value || 'HARIZA LIVE',
      topic: $('liveTopic').value, audience: $('liveAudience').value,
      startsAt: new Date(at).toISOString() } });
    $('liveStatus').textContent = '🗓️ ' + t('scheduleLive') + ' ✓';
    loadSchedules();
  } catch (err) { $('liveStatus').textContent = err.message; }
};
$('liveSongPlayBtn').onclick = () => {
  if ($('liveSongAudio').paused) playLiveSong(); else pauseLiveSong();
};
$('liveSongVolume').oninput = e => { $('liveSongVolumeLive').value = e.target.value;
  if (liveSongGain) liveSongGain.gain.value = Number(e.target.value) / 100; };
$('liveSongVolumeLive').oninput = e => { $('liveSongVolume').value = e.target.value;
  if (liveSongGain) liveSongGain.gain.value = Number(e.target.value) / 100; };
$('liveSongSelect').onchange = e => { $('liveSongSelectLive').value = e.target.value; liveMyAudio = null; };
function onMyAudioFile(input) {
  const file = input.files && input.files[0]; if (!file) return;
  if (liveMyAudio && liveMyAudio.audioUrl.startsWith('blob:')) URL.revokeObjectURL(liveMyAudio.audioUrl);
  liveMyAudio = { postId: 'my-audio', title: file.name.replace(/\.[^.]+$/, ''), audioUrl: URL.createObjectURL(file) };
  $('liveSongSelect').value = ''; $('liveSongSelectLive').value = '';
  $('liveStatus').textContent = '🎵 ' + liveMyAudio.title;
  if (liveIsHost && currentLiveId) playLiveSong();
}
$('liveMyAudioFile').onchange = e => onMyAudioFile(e.target);
$('liveMyAudioFileLive').onchange = e => onMyAudioFile(e.target);
$('liveSongSelectLive').onchange = e => { $('liveSongSelect').value = e.target.value; liveMyAudio = null;
  if (!$('liveSongAudio').paused) playLiveSong(); };
async function acquireGuestMedia(mode) {
  const audio = { echoCancellation:true, noiseSuppression:true, autoGainControl:true };
  const video = { facingMode:'user', width:{ ideal:720 }, height:{ ideal:1280 } };
  const attempts = mode === 'audio'
    ? [{ audio }, { audio:true }]
    : [{ video, audio }, { video:{ facingMode:'user' }, audio:true }, { video:true, audio:true }, { video, audio:false }];
  let lastErr = null;
  for (const c of attempts) {
    try { return await navigator.mediaDevices.getUserMedia(c); }
    catch (err) { lastErr = err; }
  }
  throw lastErr || new Error('guest media');
}
function showGuestPermissionError() {
  $('liveWatchMsg').textContent = t('guestCameraBlocked');
  $('liveStatus').textContent = t('guestCameraBlocked');
  const banner = $('liveInviteBanner');
  if (banner && banner.dataset.guestBanner === 'accepted') {
    banner.innerHTML = '🎙️ ' + escapeHtml(t('guestCameraBlocked')) +
      ' <button type="button" data-guest-join-live="1">' + escapeHtml(t('guestJoinMic')) + '</button>' +
      ' <button type="button" data-guest-decline="1">' + escapeHtml(t('leaveGuest')) + '</button>';
    banner.classList.remove('hidden');
  }
}
async function activateGuest(stream, mode) {
  cameraStream = stream;
  liveIsGuest = true; liveGuestOffered = new Set();
  const hostPeer = makePeer(liveHostId, false);
  addLocalTracksToPeer(hostPeer);
  // Negotiationneeded ka intezar nahi: khud offer bhejo, host ko bhi
  // batao, aur jawab na aaye to 2 dafa dobara koshish karo.
  unlockLiveAudio();
  sendLiveOffer(liveHostId, hostPeer);
  sendLiveSignal(liveHostId, 'guest-ready', {}).catch(() => {});
  [2500, 6000].forEach(delay => setTimeout(() => {
    if (liveIsGuest && hostPeer.connectionState !== 'connected' &&
        hostPeer.signalingState === 'stable') sendLiveOffer(liveHostId, hostPeer, true);
  }, delay));
  liveMicOn = true; liveCameraOn = mode !== 'audio';
  applyLiveMediaTracks(); updateLiveMediaButtons(); sendLiveMediaState();
  closeLiveSheets();
  attachGuestStream(myUserId());
  if (lastLiveState) renderGuests(lastLiveState);
  $('liveWatchMsg').textContent = '';
}
async function becomeGuest(mode) {
  if (liveIsGuest || liveGuestStarting) return true;
  liveGuestStarting = true;
  try {
    const stream = await acquireGuestMedia(mode);
    await activateGuest(stream, mode);
    return true;
  } catch {
    liveIsGuest = false;
    showGuestPermissionError();
    return false;
  } finally { liveGuestStarting = false; }
}
function stopGuest() {
  liveIsGuest = false; updateLiveMediaButtons(); liveGuestOffered = new Set(); closeLiveSheets();
  // Remove my guest tracks from every peer but keep receiving the host.
  for (const peer of Object.values(livePeers)) {
    for (const sender of peer.getSenders()) {
      if (sender.track && cameraStream && cameraStream.getTracks().includes(sender.track)) {
        try { peer.removeTrack(sender); } catch {}
      }
    }
  }
  if (cameraStream && !liveIsHost) { cameraStream.getTracks().forEach(tr => tr.stop()); cameraStream = null; }
  sendLiveSignal('', 'guest-leave', {}).catch(() => {});
}
$('liveGuestRequestBtn').onclick = async () => {
  if (!currentLiveId) return;
  try {
    const mine = lastLiveState && (lastLiveState.guests || []).find(g => g.userId === myUserId());
    if (liveIsGuest) {
      const data = await api('/api/live/' + currentLiveId + '/guest/remove', { method:'POST', body:{} });
      stopGuest(); renderLiveState(data.live); return;
    }
    if (mine && mine.status === 'accepted') {
      await becomeGuest(mine.mode || $('liveGuestMode').value);
      return;
    }
    if (mine && mine.status === 'invited') {
      const mode = $('liveGuestMode').value;
      let stream;
      try { stream = await acquireGuestMedia(mode); }
      catch { showGuestPermissionError(); return; }
      const data = await api('/api/live/' + currentLiveId + '/guest/respond',
        { method:'POST', body:{ accept:true, mode } });
      renderLiveState(data.live);
      await activateGuest(stream, mode);
      return;
    }
    await api('/api/live/' + currentLiveId + '/guest/request',
      { method:'POST', body:{ mode: $('liveGuestMode').value } });
    $('liveGuestRequestBtn').textContent = t('guestRequestSent');
    closeLiveSheets();
  } catch (err) { $('liveWatchMsg').textContent = err.message; }
};
document.addEventListener('click', async e => {
  const battleAccept = e.target.closest('[data-battle-accept]');
  const battleReject = e.target.closest('[data-battle-reject]');
  const guestAccept = e.target.closest('[data-guest-accept]');
  const guestReject = e.target.closest('[data-guest-reject]');
  const guestRemove = e.target.closest('[data-guest-remove]');
  const guestJoin = e.target.closest('[data-guest-join]');
  const guestJoinLive = e.target.closest('[data-guest-join-live]');
  const guestDecline = e.target.closest('[data-guest-decline]');
  const pollVote = e.target.closest('[data-poll-vote]');
  const fanClaim = e.target.closest('[data-fan-claim]');
  const fanAdd = e.target.closest('[data-fan-add]');
  const fanJoin = e.target.closest('[data-fan-join]');
  if (!currentLiveId) return;
  try {
    if (fanClaim) {
      const data = await api('/api/live/' + currentLiveId + '/fan-club/claim',
        { method:'POST', body:{ task: fanClaim.dataset.fanClaim } });
      if (lastLiveState) {
        lastLiveState.myFanTasks = data.myFanTasks;
        if (data.fan && data.fan.leveledUp) lastLiveState.myFan = { ...data.fan, level: data.fan.level - 1 };
        else lastLiveState.myFan = data.fan;
        renderLiveState(lastLiveState);
        if (data.fan) lastLiveState.myFan = data.fan;
      }
      $('liveFanClubPanel').classList.remove('hidden');
    } else if (fanAdd) {
      await api('/api/users/' + fanAdd.dataset.fanAdd + '/follow', { method:'POST', body:{} });
      fanAdd.textContent = t('following'); fanAdd.disabled = true;
    } else if (fanJoin) {
      $('liveFanClubBtn').click();
    } else if (battleAccept || battleReject) {
      const data = await api('/api/live/' + currentLiveId + '/battle/respond',
        { method:'POST', body:{ accept: !!battleAccept, durationSeconds: 300 } });
      renderLiveState(data.live);
    } else if (guestAccept || guestReject) {
      const data = await api('/api/live/' + currentLiveId + '/guest/respond', { method:'POST',
        body:{ userId: (guestAccept || guestReject).dataset.guestAccept || (guestAccept || guestReject).dataset.guestReject,
               accept: !!guestAccept } });
      renderLiveState(data.live);
      if (guestAccept) closeLiveSheets();
    } else if (guestRemove) {
      const data = await api('/api/live/' + currentLiveId + '/guest/remove',
        { method:'POST', body:{ userId: guestRemove.dataset.guestRemove } });
      renderLiveState(data.live);
    } else if (guestJoin) {
      // Camera/mic first: if permission is blocked the guest stays
      // 'invited' and can retry, instead of an empty accepted seat.
      const mode = $('liveGuestMode').value;
      let stream;
      try { stream = await acquireGuestMedia(mode); }
      catch { showGuestPermissionError(); return; }
      try {
        const data = await api('/api/live/' + currentLiveId + '/guest/respond',
          { method:'POST', body:{ accept:true, mode } });
        renderLiveState(data.live);
        await activateGuest(stream, mode);
      } catch (err) {
        stream.getTracks().forEach(tr => tr.stop());
        throw err;
      }
    } else if (guestJoinLive) {
      const mine = lastLiveState && (lastLiveState.guests || []).find(g => g.userId === myUserId());
      await becomeGuest((mine && mine.mode) || $('liveGuestMode').value);
    } else if (guestDecline) {
      const data = await api('/api/live/' + currentLiveId + '/guest/respond',
        { method:'POST', body:{ accept:false } });
      renderLiveState(data.live);
    } else if (pollVote) {
      const data = await api('/api/live/' + currentLiveId + '/poll/vote',
        { method:'POST', body:{ optionIndex: Number(pollVote.dataset.pollVote) } });
      renderLiveState(data.live);
    }
  } catch (err) { $('liveWatchMsg').textContent = err.message; $('liveStatus').textContent = err.message; }
});
loadLiveSongs();

$('liveGiftBtn').onclick = toggleLiveGiftPanel;
$('liveGiftTopBtn').onclick = toggleLiveGiftPanel;
async function patchLiveSettings(body) {
  if (!currentLiveId || !liveIsHost) return;
  try {
    const data = await api('/api/live/' + currentLiveId + '/settings', { method:'PATCH', body });
    renderLiveState(data.live);
  } catch (err) { $('liveStatus').textContent = err.message; }
}
$('liveSetTopic').onchange = e => patchLiveSettings({ topic: e.target.value });
$('liveSetAudience').onchange = e => patchLiveSettings({ audience: e.target.value });
$('liveSetGifts').onchange = e => patchLiveSettings({ giftsOn: e.target.checked });
$('liveGoalBtn').onclick = async () => {
  if (!currentLiveId) return;
  try {
    const data = await api('/api/live/' + currentLiveId + '/settings',
      { method:'PATCH', body:{ giftGoal: Number($('liveGiftGoal').value || 0) } });
    renderLiveState(data.live);
  } catch (err) { $('liveStatus').textContent = err.message; }
};
$('liveCommentsToggleBtn').onclick = async () => {
  if (!currentLiveId) return;
  try {
    const data = await api('/api/live/' + currentLiveId + '/settings',
      { method:'PATCH', body:{ commentsOn: !liveCommentsOn } });
    renderLiveState(data.live);
  } catch (err) { $('liveStatus').textContent = err.message; }
};
$('liveTitleBtn').onclick = async () => {
  if (!currentLiveId) return;
  try {
    const data = await api('/api/live/' + currentLiveId + '/settings',
      { method:'PATCH', body:{ title: $('liveTitle').value } });
    renderLiveState(data.live);
  } catch (err) { $('liveStatus').textContent = err.message; }
};
document.addEventListener('click', async e => {
  if (!currentLiveId) return;
  const pin = e.target.closest('[data-live-pin]');
  const unpin = e.target.closest('[data-live-unpin]');
  const mute = e.target.closest('[data-live-mute]');
  const block = e.target.closest('[data-live-block]');
  try {
    if (pin) renderLiveState((await api('/api/live/' + currentLiveId + '/pin',
      { method:'POST', body:{ commentId: pin.dataset.livePin } })).live);
    else if (unpin) renderLiveState((await api('/api/live/' + currentLiveId + '/pin',
      { method:'POST', body:{ commentId: '' } })).live);
    else if (mute) await api('/api/live/' + currentLiveId + '/moderate',
      { method:'POST', body:{ userId: mute.dataset.liveMute, action:'mute' } });
    else if (block) await api('/api/live/' + currentLiveId + '/moderate',
      { method:'POST', body:{ userId: block.dataset.liveBlock, action:'block' } });
  } catch (err) { $('liveWatchMsg').textContent = err.message; }
});



// ---------- Reels create + first-time permissions ----------
$('createReelCameraBtn').onclick = () => { setPostKind('reel'); openCamera('post'); };
$('createReelGalleryBtn').onclick = () => openComposer('video', 'reel');
function maybeShowPermissions() {
  if (!localStorage.getItem('hariza-permissions-asked') && $('permissionCard')) $('permissionCard').classList.remove('hidden');
}
if($('allowCameraBtn'))$('allowCameraBtn').onclick = async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    stream.getTracks().forEach(track => track.stop());
    alert(t('cameraAllowed'));
  } catch {
    alert(t('cameraMicAllowFail'));
  }
  localStorage.setItem('hariza-permissions-asked', '1');
  if($('permissionCard'))$('permissionCard').classList.add('hidden');
};
if($('skipPermissionBtn'))$('skipPermissionBtn').onclick = () => {
  localStorage.setItem('hariza-permissions-asked', '1');
  if($('permissionCard'))$('permissionCard').classList.add('hidden');
};

// ---------- Notifications (v82): English/Urdu/Arabic text + click target ----------
// Stored text is canonical English; the card is rendered from type + actor
// + target data in the selected app language, so old notifications (some
// Roman Urdu) also display correctly in English mode.
let notificationsData = [];
function notifFill(template, values) {
  return String(template || '').replace(/\{(\w+)\}/g, (m, k) =>
    values && values[k] !== undefined ? String(values[k]) : m);
}
function notifActorName(n) {
  if (n.actor && n.actor.name) return n.actor.name;
  const m = String(n.text || '').match(/^(.+?) (?:liked|commented|replied|started|requested|accepted|sent|is calling|joined|invited|made|shared|scheduled|reported|now has|ne )/);
  return m ? m[1] : 'HARIZA SOCIAL';
}
function notifQuotedTitle(n) {
  const d = n.data || {};
  if (d.liveTitle) return d.liveTitle;
  const m = String(n.text || '').match(/"([^"]+)"/);
  return m ? m[1] : 'HARIZA LIVE';
}
function notificationText(n) {
  const d = n.data || {};
  const name = notifActorName(n);
  const kind = (n.post && n.post.kind) || d.postKind ||
    (/reel/i.test(String(n.text || '')) ? 'reel' : 'post');
  const title = notifQuotedTitle(n);
  switch (n.type) {
    case 'like': return notifFill(t(kind === 'reel' ? 'notifLikeReel' : 'notifLikePost'), { name });
    case 'comment': return notifFill(t(kind === 'reel' ? 'notifCommentReel' : 'notifCommentPost'), { name });
    case 'comment_reply': return notifFill(t('notifCommentReply'), { name });
    case 'video_reply': return notifFill(t('notifVideoReply'), { name });
    case 'comment_like': return notifFill(t('notifCommentLike'), { name });
    case 'follow': return notifFill(t('notifFollow'), { name });
    case 'follow_request': return notifFill(t('notifFollowRequest'), { name });
    case 'follow_accepted': return notifFill(t('notifFollowAccepted'), { name });
    case 'message': return notifFill(t('notifMessage'), { name });
    case 'call': return notifFill(t((d.callKind || (/video/i.test(String(n.text || '')) ? 'video' : 'audio')) === 'video'
      ? 'notifCallVideo' : 'notifCallAudio'), { name });
    case 'invite_joined': return notifFill(t(
      (d.variant || (/requested to follow/.test(String(n.text || '')) ? 'requested' : 'following')) === 'requested'
        ? 'notifInviteJoinedRequested' : 'notifInviteJoinedFollowing'), { name });
    case 'invite_milestone': {
      const text = String(n.text || '');
      const count = d.inviteCount || (text.match(/invited (\d+) friends/) || [])[1] || '';
      const badge = d.badge || (text.match(/earned the (.+?) badge/) || [])[1] || '';
      if (d.badgeKey === 'bluetick' || /eligible to request a blue tick/.test(text)) {
        return notifFill(t('notifInviteBlueTick'), { count });
      }
      return notifFill(t('notifInviteMilestone'), { count, badge });
    }
    case 'verification_approved':
      return t(d.variant === 'granted' || /has given your account/.test(String(n.text || ''))
        ? 'notifBlueGranted' : 'notifBlueApproved');
    case 'verification_rejected':
      return t(d.variant === 'removed' || /has been removed/.test(String(n.text || ''))
        ? 'notifBlueRemoved' : 'notifBlueRejected');
    case 'verification_request': return notifFill(t('notifBlueRequest'), { name });
    case 'warning': {
      let out = localizeModerationError(n.text);
      const until = String(n.text || '').match(/restricted from posting and commenting until (.+?)\. No abusive/);
      if (until && currentLang() !== 'en') {
        out += ' ' + notifFill(t('modRestricted'), { date: until[1] });
      }
      return out;
    }
    case 'warning_owner_flag': {
      const count = d.strike || (String(n.text || '').match(/now has (\d+) warnings/) || [])[1] || '';
      return notifFill(t('notifWarningOwner'), { name, count });
    }
    case 'content_report': {
      const contentType = d.contentType ||
        (String(n.text || '').match(/reported a (\w+)|a (\w+) was reported/) || []).slice(1).find(Boolean) || 'post';
      const kindWord = t(contentType === 'reel' ? 'notifKindReel'
        : contentType === 'comment' ? 'notifKindComment' : 'notifKindPost');
      return notifFill(t('notifReport'), { name, kind: kindWord });
    }
    case 'wallet_request':
    case 'wallet_decision':
    case 'admin_coins': return localizeServerMessage(n.text);
    case 'live_share': return notifFill(t('notifLiveShare'), { name, title });
    case 'live_battle': return notifFill(t('notifLiveBattle'), { name });
    case 'live_guest': return notifFill(t('notifLiveGuest'), { name });
    case 'live_moderator': return notifFill(t('notifLiveModerator'), { name });
    case 'live_scheduled': return notifFill(t('notifLiveScheduled'), { name, title });
    case 'live_reminder': return notifFill(t('notifLiveReminder'), { name, title });
    default:
      return String(n.text || '')
        .replace(/ ne aap ki post like ki\.?/g, ' liked your post.')
        .replace(/ ne aap ka comment like kiya\.?/g, ' liked your comment.')
        .replace(/ ne message bheja\.?/g, ' sent you a message.');
  }
}
function notificationPreview(n) {
  const d = n.data || {};
  if (d.preview) return String(d.preview);
  if (n.post && n.post.available) {
    return [n.post.title, n.post.caption].filter(Boolean).join(' — ');
  }
  if (n.post && !n.post.available) return t('notifPostUnavailable');
  return '';
}
function notificationIcon(n) {
  const icons = { like:'❤️', comment:'💬', comment_reply:'↩️', video_reply:'🎥', comment_like:'❤️',
    follow:'👤', follow_request:'👤', follow_accepted:'✅', message:'💬', call:'📞',
    invite_joined:'🎁', invite_milestone:'🏆', verification_approved:'☑️',
    verification_rejected:'☑️', verification_request:'☑️', warning:'⚠️',
    warning_owner_flag:'⚠️', content_report:'⚠️', live_share:'🔴', live_battle:'⚔️',
    live_guest:'🎙️', live_moderator:'🛡️', live_scheduled:'🗓️', live_reminder:'🔴',
    wallet_request:'💳', wallet_decision:'💳', admin_coins:'🪙' };
  return icons[n.type] || '🔔';
}
function notificationTime(n) {
  const then = new Date(n.createdAt).getTime();
  if (!then) return '';
  const sec = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (sec < 60) return t('notifJustNow');
  const mins = Math.floor(sec / 60);
  if (mins < 60) return notifFill(t('notifMinutesAgo'), { n: mins });
  const hours = Math.floor(mins / 60);
  if (hours < 24) return notifFill(t('notifHoursAgo'), { n: hours });
  const days = Math.floor(hours / 24);
  if (days < 30) return notifFill(t('notifDaysAgo'), { n: days });
  return new Date(n.createdAt).toLocaleDateString();
}
function notificationHtml(n, index) {
  const actor = n.actor || { name: notifActorName(n), username: '', profilePicUrl: '' };
  const preview = notificationPreview(n);
  const thumb = n.post && n.post.available && n.post.thumbnailUrl
    ? (n.post.mediaType === 'video'
      ? `<span class="notif-thumb"><video src="${escapeHtml(n.post.thumbnailUrl)}" muted playsinline preload="metadata"></video><span class="notif-thumb-badge">🎬</span></span>`
      : `<span class="notif-thumb"><img src="${escapeHtml(n.post.thumbnailUrl)}" alt=""></span>`)
    : `<span class="notif-thumb notif-thumb-icon" aria-hidden="true">${notificationIcon(n)}</span>`;
  return `<button type="button" class="card notif-card${n.read ? '' : ' notif-unread'}" data-notification-index="${index}">
    <span class="notif-avatar">${avatarHtml(actor)}</span>
    <span class="notif-main">
      <span class="notif-text">${n.read ? '' : '<span class="notif-dot" aria-hidden="true"></span>'}<strong>${escapeHtml(notificationText(n))}</strong>${actor.username ? ` <span class="muted">@${escapeHtml(actor.username)}</span>` : ''}</span>
      ${preview ? `<span class="notif-preview">${escapeHtml(preview)}</span>` : ''}
      <span class="notif-time" title="${escapeHtml(new Date(n.createdAt).toLocaleString())}">${escapeHtml(notificationTime(n))}</span>
    </span>
    ${thumb}
  </button>`;
}
function highlightNotificationComment(commentId) {
  if (!commentId) return;
  const el = document.querySelector('[data-comment-id="' + commentId + '"]');
  if (!el) return;
  el.classList.add('notif-comment-highlight');
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  setTimeout(() => el.classList.remove('notif-comment-highlight'), 4000);
}
async function openNotificationPost(n) {
  const postId = (n.target && n.target.id) || n.postId;
  let post;
  try {
    post = (await api('/api/posts/' + encodeURIComponent(postId))).post;
  } catch {
    alert(t('notifPostUnavailable'));
    return;
  }
  const commentId = (n.data && n.data.commentId) || '';
  if (post.kind === 'reel') {
    showOnlyPage('reels');
    await loadFeed();
    const box = $('reelsFeed');
    const slides = box ? [...box.querySelectorAll('[data-reel-slide]')] : [];
    const index = slides.findIndex(slide => slide.dataset.postId === post.id);
    if (index < 0) { alert(t('notifPostUnavailable')); return; }
    if (box && box.clientHeight) box.scrollTop = index * box.clientHeight;
    if (commentId) {
      const panel = $('reel-comments-' + post.id);
      if (panel) panel.classList.remove('hidden');
      setTimeout(() => highlightNotificationComment(commentId), 150);
    }
    return;
  }
  showOnlyPage('home');
  await loadFeed();
  let article = document.querySelector('[data-post="' + post.id + '"]');
  if (!article) {
    // Exact post is not in the current feed list (e.g. group/only-me):
    // render that one post at the top so the click still opens it.
    $('feed').insertAdjacentHTML('afterbegin', postHtml(post));
    bindPostActions();
    article = document.querySelector('[data-post="' + post.id + '"]');
  }
  if (commentId) {
    const comments = $('comments-' + post.id);
    if (comments) comments.classList.remove('hidden');
  }
  if (article) article.scrollIntoView({ block: 'start', behavior: 'smooth' });
  if (commentId) setTimeout(() => highlightNotificationComment(commentId), 250);
}
async function openNotification(n) {
  if (!n) return;
  const target = n.target || { type: 'notifications', id: '' };
  const d = n.data || {};
  try {
    if (target.type === 'post') { await openNotificationPost(n); return; }
    if (target.type === 'profile') {
      const userId = target.id || n.actorId;
      if (userId) { openUserProfile(userId); return; }
    }
    if (target.type === 'chat') {
      const userId = target.id || n.actorId;
      if (userId) {
        await openChat();
        startChat(userId, n.actor ? n.actor.name : notifActorName(n),
          n.actor ? n.actor.profilePicUrl : '');
        return;
      }
    }
    if (target.type === 'live') {
      const liveId = target.id || d.liveId;
      showOnlyPage('live');
      if (liveId) {
        const lives = (await api('/api/live').catch(() => ({ lives: [] }))).lives || [];
        if (lives.some(live => live.id === liveId && live.active)) {
          watchLive(liveId);
          return;
        }
        alert(t('liveEnded'));
      }
      loadLives();
      return;
    }
    if (target.type === 'scheduled_live') {
      showOnlyPage('live');
      const liveId = target.id || d.liveId;
      const lives = (await api('/api/live').catch(() => ({ lives: [] }))).lives || [];
      if (liveId && lives.some(live => live.id === liveId && live.active)) {
        watchLive(liveId);
        return;
      }
      await loadLives();
      const schedules = $('liveSchedules');
      if (schedules) schedules.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    if (target.type === 'invite') { openInviteFriends(); return; }
    if (target.type === 'settings') { openSettings(); return; }
    showOnlyPage('notifications');
    loadNotifications();
    window.scrollTo(0, 0);
  } catch (err) {
    alert(err.message || t('notifPostUnavailable'));
  }
}

async function loadNotifications(markRead = false) {
  try {
    const data = await api('/api/notifications');
    $('notificationCount').textContent = data.unread ? ' ' + data.unread : '';
    let requestsHtml = '';
    try {
      const fr = await api('/api/follow-requests');
      if (fr.requests && fr.requests.length) {
        requestsHtml = '<h3 class="section-title">' + escapeHtml(t('followRequestsTitle')) + '</h3>' + fr.requests.map(r =>
          `<div class="card user-row"><button type="button" data-user-profile="${escapeHtml(r.user.id)}" style="background:none;border:none;color:inherit;padding:0">${avatarHtml(r.user)}</button>
           <div class="grow"><button type="button" data-user-profile="${escapeHtml(r.user.id)}" style="background:none;border:none;color:inherit;padding:0;font:inherit"><strong>${escapeHtml(r.user.name)}</strong></button>
           <div class="muted">@${escapeHtml(r.user.username)} ${escapeHtml(t('wantsToFollow'))}</div></div>
           <button type="button" class="primary" data-fr-accept="${escapeHtml(r.user.id)}">${escapeHtml(t('accept'))}</button>
           <button type="button" class="secondary" data-fr-reject="${escapeHtml(r.user.id)}">${escapeHtml(t('reject'))}</button></div>`).join('');
      }
    } catch {}
    try {
      const vr = await api('/api/verification/requests');
      if (vr.requests && vr.requests.length) {
        requestsHtml += '<h3 class="section-title">' + escapeHtml(t('blueTickRequestsTitle')) + '</h3>' + vr.requests.map(r => {
          const p = r.blueTickProgress || {};
          const pathText = p.invitePath && p.invitePath.complete
            ? fmtCount(p.invitePath.invites) + ' invites'
            : fmtCount(r.user.followers) + ' followers · ' + fmtCount(r.user.totalLikes) + ' likes · ' + (r.user.posts || 0) + ' posts/reels';
          return `<div class="card"><div class="user-row"><button type="button" data-user-profile="${escapeHtml(r.user.id)}" style="background:none;border:none;color:inherit;padding:0">${avatarHtml(r.user)}</button>
           <div class="grow"><button type="button" data-user-profile="${escapeHtml(r.user.id)}" style="background:none;border:none;color:inherit;padding:0;font:inherit"><strong>${escapeHtml(r.user.name)}</strong></button>${inviteBadgeHtml(r.user)}
           <div class="muted">@${escapeHtml(r.user.username)} · ${escapeHtml(pathText)} · requested a blue tick</div>
           <div class="muted">Name on CNIC confirmed by applicant: ${r.nameConfirmed ? 'Yes' : 'No'} — compare CNIC photo with live face photo, then approve or reject. Documents are deleted after your decision.</div></div>
           <button type="button" class="primary" data-vr-approve="${escapeHtml(r.user.id)}">${escapeHtml(t('approveWord'))}</button>
           <button type="button" class="secondary" data-vr-reject="${escapeHtml(r.user.id)}">${escapeHtml(t('reject'))}</button></div>
           <div class="vdoc-review">
             <figure><img data-vdoc-img="${escapeHtml(r.documents.cnicFront)}" alt="CNIC front"><figcaption>CNIC Front</figcaption></figure>
             <figure><img data-vdoc-img="${escapeHtml(r.documents.cnicBack)}" alt="CNIC back"><figcaption>CNIC Back</figcaption></figure>
             <figure><img data-vdoc-img="${escapeHtml(r.documents.selfie)}" alt="Live face photo"><figcaption>Live Face</figcaption></figure>
           </div></div>`;
        }).join('');
      }
    } catch {}
    try {
      const mr = await api('/api/moderation/reports');
      if (mr.reports && mr.reports.length) {
        requestsHtml += '<h3 class="section-title">' + escapeHtml(t('reportsTitle')) + '</h3>' + mr.reports.map(r =>
          `<div class="card"><div><strong>${escapeHtml(r.contentType)}</strong> · @${escapeHtml(r.author ? r.author.username : '')} · reported by @${escapeHtml(r.reporter ? r.reporter.username : '')}</div>
           <p>${escapeHtml(r.preview)}</p><div class="muted">${escapeHtml(r.reason)} · ${new Date(r.createdAt).toLocaleString()}</div>
           <button type="button" class="primary" data-mod-delete-warn="${escapeHtml(r.id)}">${escapeHtml(t('deleteWarn'))}</button>
           <button type="button" class="secondary" data-mod-dismiss="${escapeHtml(r.id)}">${escapeHtml(t('dismissReport'))}</button></div>`).join('');
      }
    } catch {}
    notificationsData = data.notifications || [];
    $('notificationsList').innerHTML = requestsHtml + (notificationsData.length
      ? notificationsData.map((n, i) => notificationHtml(n, i)).join('')
      : (requestsHtml ? '' : '<p class="empty">' + escapeHtml(t('noNotifications')) + '</p>'));
    document.querySelectorAll('[data-notification-index]').forEach(card => {
      card.onclick = () => openNotification(notificationsData[Number(card.dataset.notificationIndex)]);
    });
    document.querySelectorAll('[data-vdoc-img]').forEach(async img => {
      try {
        const res = await fetch(img.dataset.vdocImg, { headers: token ? { Authorization: 'Bearer ' + token } : {} });
        if (!res.ok) throw new Error('doc');
        img.src = URL.createObjectURL(await res.blob());
      } catch { img.alt = 'Document could not be loaded'; }
    });
    document.querySelectorAll('[data-fr-accept]').forEach(btn => btn.onclick = async () => {
      await api('/api/follow-requests/' + btn.dataset.frAccept + '/accept', { method: 'POST', body: {} });
      loadNotifications();
    });
    document.querySelectorAll('[data-fr-reject]').forEach(btn => btn.onclick = async () => {
      await api('/api/follow-requests/' + btn.dataset.frReject + '/reject', { method: 'POST', body: {} });
      loadNotifications();
    });
    document.querySelectorAll('[data-vr-approve]').forEach(btn => btn.onclick = async () => {
      await api('/api/verification/requests/' + btn.dataset.vrApprove + '/approve', { method: 'POST', body: {} });
      loadNotifications();
    });
    document.querySelectorAll('[data-vr-reject]').forEach(btn => btn.onclick = async () => {
      await api('/api/verification/requests/' + btn.dataset.vrReject + '/reject', { method: 'POST', body: {} });
      loadNotifications();
    });
    document.querySelectorAll('[data-mod-delete-warn]').forEach(btn => btn.onclick = async () => {
      if (!confirm('Delete this content and warn the account?')) return;
      await api('/api/moderation/reports/' + btn.dataset.modDeleteWarn + '/delete-warn', { method: 'POST', body: {} });
      loadNotifications();
    });
    document.querySelectorAll('[data-mod-dismiss]').forEach(btn => btn.onclick = async () => {
      await api('/api/moderation/reports/' + btn.dataset.modDismiss + '/dismiss', { method: 'POST', body: {} });
      loadNotifications();
    });
    if (markRead && data.unread) {
      await api('/api/notifications/read', { method:'POST', body:{} });
      $('notificationCount').textContent = '';
    }
  } catch {}
}
$('notificationsBtn').onclick = () => { showOnlyPage('notifications'); loadNotifications(true); };

// ---------- Settings ----------
function openSettings() {
  if (!me) return;
  const settings = me.settings || {};
  $('settingsName').textContent = me.name || '';
  $('settingsUsername').textContent = '@' + (me.username || '');
  $('settingsEmail').textContent = 'Email: ' + (me.email || '');
  $('settingsMobile').textContent = 'Mobile: ' + (me.mobile || '');
  $('settingsPostAudience').value = settings.defaultPostAudience || 'public';
  $('settingsStatusAudience').value = settings.defaultStatusAudience || 'public';
  $('notifyLikes').checked = settings.notifyLikes !== false;
  $('notifyComments').checked = settings.notifyComments !== false;
  $('notifyFollowers').checked = settings.notifyFollowers !== false;
  $('notifyStatus').checked = settings.notifyStatus !== false;
  $('settingsLanguage').value = settings.language || localStorage.getItem('harizaLanguage') || 'en';
  $('settingsTheme').value = settings.theme || localStorage.getItem('harizaTheme') || 'navy';
  $('settingsMessage').textContent = '';
  renderModerationStatus();
  showOnlyPage('settings');
}
if($('settingsBtn'))$('settingsBtn').onclick = openSettings;
$('settingsProfileBtn').onclick = () => document.querySelector('[data-page="profile"]').click();
$('settingsPasswordBtn').onclick = () => {
  document.querySelector('[data-page="profile"]').click();
  setTimeout(() => $('oldPassword').focus(), 100);
};
$('settingsDownloadBtn').onclick = () => $('downloadAppBtn').click();
$('settingsLogoutBtn').onclick = () => $('logoutBtn').click();
$('settingsForm').onsubmit = async (e) => {
  e.preventDefault();
  try {
    const data = await api('/api/settings', { method: 'PATCH', body: {
      defaultPostAudience: $('settingsPostAudience').value,
      defaultStatusAudience: $('settingsStatusAudience').value,
      notifyLikes: $('notifyLikes').checked,
      notifyComments: $('notifyComments').checked,
      notifyFollowers: $('notifyFollowers').checked,
      notifyStatus: $('notifyStatus').checked,
      language: $('settingsLanguage').value,
      theme: $('settingsTheme').value,
    }});
    me.settings = data.settings;
    $('postAudience').value = data.settings.defaultPostAudience;
    applyLanguage(data.settings.language);
    applyTheme(data.settings.theme);
    $('settingsMessage').textContent = 'Settings save ho gayin.';
  } catch (err) { $('settingsMessage').textContent = err.message; }
};

// ---------- Public Groups ----------
let groupsData = [];
let currentGroup = null;
async function loadGroups() {
  try {
    const data = await api('/api/groups');
    groupsData = data.groups;
    $('exploreGroups').innerHTML = groupsData.length
      ? groupsData.map(group => `<div class="card">
          <div class="group-dp">${escapeHtml((group.name||'G')[0].toUpperCase())}</div><strong>${escapeHtml(group.name)}</strong>
          <div class="muted">🌍 Public Group · ${group.members} member${group.members === 1 ? '' : 's'} · Admin @${escapeHtml(group.owner ? group.owner.username : '')}</div>
          <p>${escapeHtml(group.description || '')}</p>
          <button class="primary" type="button" data-open-group="${escapeHtml(group.id)}">Open Group</button>
          <button class="secondary" type="button" data-join-group="${escapeHtml(group.id)}">${group.joinedByMe ? 'Leave Group' : 'Join Group'}</button><button class="secondary" type="button" data-invite-group="${escapeHtml(group.id)}">Invite</button>
        </div>`).join('')
      : '<p class="empty">No groups yet. Create the first public group.</p>';
    $('sideGroups').innerHTML = groupsData.length
      ? groupsData.slice(0, 5).map(g => `<div class="side-group"><strong>${escapeHtml(g.name)}</strong><div class="muted">${g.members} members</div></div>`).join('')
      : '<p class="muted">No groups yet. Create the first group.</p>';
    $('postGroupSelect').innerHTML = '<option value="">No group</option>' +
      groupsData.filter(g => g.joinedByMe).map(g =>
        `<option value="${escapeHtml(g.id)}">👥 ${escapeHtml(g.name)}</option>`).join('');
    document.querySelectorAll('[data-open-group]').forEach(btn => {
      btn.onclick = () => openGroup(btn.dataset.openGroup);
    });
    document.querySelectorAll('[data-join-group]').forEach(btn => {
      btn.onclick = async () => {
        try {
          await api('/api/groups/' + btn.dataset.joinGroup + '/join', { method: 'POST', body: {} });
          await loadGroups();
        } catch (err) { alert(err.message); }
      };
    });
  } catch {}
}
async function openGroup(groupId) {
  currentGroup = groupsData.find(g => g.id === groupId);
  if (!currentGroup) return;
  showOnlyPage('group');
  $('groupTitle').textContent = '👥 ' + currentGroup.name;
  $('groupMeta').textContent = '🌍 Public Group · ' + currentGroup.members + ' members · ' + (currentGroup.description || '');
  $('groupJoinBtn').textContent = currentGroup.joinedByMe ? 'Leave Group' : 'Join Group';
  $('groupDeleteBtn').classList.toggle('hidden', !currentGroup.owner || currentGroup.owner.id !== me.id);
  $('groupPosts').innerHTML = '<p class="empty">Loading posts...</p>';
  try {
    const data = await api('/api/groups/' + groupId + '/posts');
    $('groupPosts').innerHTML = data.posts.length
      ? data.posts.map(postHtml).join('')
      : '<p class="empty">No posts in this group yet.</p>';
    bindPostActions();
  } catch (err) {
    $('groupPosts').innerHTML = `<p class="empty">${escapeHtml(err.message)}</p>`;
  }
}
document.querySelectorAll('[data-side-page]').forEach(btn => {
  btn.onclick = () => document.querySelector(`[data-page="${btn.dataset.sidePage}"]`).click();
});
$('sideSettingsBtn').onclick = openSettings;
$('sideStatusBtn').onclick = openStatusCreate;
$('sideGroupsBtn').onclick = () => document.querySelector('[data-page="explore"]').click();
$('sideSongsBtn').onclick = () => document.querySelector('[data-page="explore"]').click();
function openCreateGroup() { showOnlyPage('create-group'); $('groupName').focus(); }
$('createGroupBtn').onclick = openCreateGroup;
$('homeCreateGroupBtn').onclick = openCreateGroup;
$('sideCreateGroupBtn').onclick = openCreateGroup;
$('groupsBtn').onclick = () => { showOnlyPage('explore'); loadExplore(); setTimeout(()=>{ const g=$('exploreGroups'); if(g) g.scrollIntoView({behavior:'smooth',block:'start'}); },350); };
$('createGroupBackBtn').onclick = () => document.querySelector('[data-page="explore"]').click();
$('groupForm').onsubmit = async (e) => {
  e.preventDefault();
  try {
    const data = await api('/api/groups', { method: 'POST', body: {
      name: $('groupName').value, description: $('groupDescription').value,
    }});
    e.target.reset();
    $('groupMessage').textContent = 'Public group ban gaya.';
    await loadGroups();
    openGroup(data.group.id);
  } catch (err) { $('groupMessage').textContent = err.message; }
};
$('groupBackBtn').onclick = () => document.querySelector('[data-page="explore"]').click();
$('groupJoinBtn').onclick = async () => {
  if (!currentGroup) return;
  try {
    await api('/api/groups/' + currentGroup.id + '/join', { method: 'POST', body: {} });
    await loadGroups();
    openGroup(currentGroup.id);
  } catch (err) { alert(err.message); }
};
$('groupPostBtn').onclick = () => {
  if (!currentGroup) return;
  if (!currentGroup.joinedByMe) { alert(t('joinGroupFirst')); return; }
  document.querySelector('[data-page="create"]').click();
  $('postGroupSelect').value = currentGroup.id;
};
$('groupDeleteBtn').onclick = async () => {
  if (!currentGroup || !confirm('Ye group delete kar dein?')) return;
  try {
    await api('/api/groups/' + currentGroup.id, { method: 'DELETE' });
    await loadGroups();
    document.querySelector('[data-page="explore"]').click();
  } catch (err) { alert(err.message); }
};
async function loadSavedPosts() {
  if (!me || !$('savedPosts')) return;
  try {
    const data = await api('/api/posts');
    const saved = data.posts.filter(p => p.savedByMe);
    $('savedPosts').innerHTML = saved.length
      ? saved.map(postHtml).join('')
      : '<p class="empty">' + escapeHtml(t('noSavedPosts')) + '</p>';
    bindPostActions();
  } catch {}
}

// ---------- Explore / Search ----------
let exploreUsersData = [];
let explorePostsData = [];

function renderExplore() {
  const query = $('searchInput').value.trim().toLowerCase().replace(/^[@#]/, '');
  const matches = (values) => !query || values.some(value =>
    String(value || '').toLowerCase().includes(query));

  const defaultUsernames = ['harizasocial', 'muhammadharis'];
  const users = query ? exploreUsersData.filter(u =>
    matches([u.name, u.username]))
    : defaultUsernames.map(username => exploreUsersData.find(u =>
        String(u.username || '').toLowerCase() === username)).filter(Boolean);
  const peopleTitle = $('explorePeopleTitle');
  if (peopleTitle) peopleTitle.classList.remove('hidden');
  const userCard = u => `
      <div class="card user-row">
        <button type="button" data-user-profile="${u.id}" style="background:none;border:none;color:inherit;padding:0">${avatarHtml(u)}</button>
        <div class="grow"><button type="button" data-user-profile="${u.id}" style="background:none;border:none;color:inherit;padding:0;font:inherit"><strong>${escapeHtml(u.name)}</strong></button>${verifiedBadge(u)}
          <div class="muted"><button type="button" data-user-profile="${u.id}" style="background:none;border:none;color:inherit;padding:0;font:inherit;cursor:pointer">@${escapeHtml(u.username)}</button> · ${u.followers} followers</div></div>
        <button class="follow-btn ${followBtnClass(u)}" data-follow="${u.id}">${followBtnLabel(u)}</button>
      </div>`;
  $('exploreUsers').innerHTML = !query
    ? users.map(userCard).join('') +
      '<p class="empty">Search by name or @username to find more people.</p>'
    : users.length ? users.map(userCard).join('')
    : '<p class="empty">No people found for this search.</p>';

  const posts = explorePostsData.filter(p =>
    matches([p.title, p.caption, p.location, p.mediaName, p.mediaType, p.author.name, p.author.username, ...(p.hashtags || [])]));
  $('explorePosts').innerHTML = posts.length ? posts.map(p => `
      <article class="post">
        <div class="post-head">
          <button type="button" data-user-profile="${p.author.id}" style="background:none;border:none;color:inherit;padding:0">${avatarHtml(p.author)}</button>
          <div><button type="button" data-user-profile="${p.author.id}" style="background:none;border:none;color:inherit;padding:0;font:inherit"><strong>${escapeHtml(p.author.name)}</strong></button>${verifiedBadge(p.author)}
          <div class="muted">@${escapeHtml(p.author.username)}</div></div>${me && p.author.id!==me.id?`<button type="button" class="follow-btn ${followBtnClass(p.author)}" data-post-follow="${p.author.id}">${followBtnLabel(p.author)}</button>`:''}
        </div>
        ${p.title ? `<div class="post-title">${mentionHtml(p.title,p.mentions)}</div>` : ''}
        ${mediaHtml(p)}
        ${p.caption ? `<p>${mentionHtml(p.caption,p.mentions)}</p>` : ''}
        ${p.hashtags.length ? `<div class="hashtags">${p.hashtags.map(h => '#' + escapeHtml(h)).join(' ')}</div>` : ''}
        ${p.location ? `<div class="location">📍 ${escapeHtml(p.location)}</div>` : ''}
        <div class="post-actions"><span>${p.likedByMe ? '❤️' : '🤍'} ${p.likes}</span><button type="button" data-comments-toggle="${p.id}">💬 ${p.comments.length}</button><span>↗ ${p.shares||0}</span><span class="post-views" data-views-for="${p.id}">${viewsLabel(p)}</span></div>
      </article>`).join('')
    : `<p class="empty">${query ? 'No posts found for this search.' : 'No posts yet.'}</p>`;

  document.querySelectorAll('[data-follow]').forEach(btn => {
    btn.onclick = async () => {
      await api('/api/users/' + btn.dataset.follow + '/follow', { method: 'POST', body: {} });
      loadExplore();
    };
  });
}


let albumsData = [];
let currentAlbum = null;
function renderAlbums() {
  $('exploreAlbums').innerHTML = albumsData.length
    ? `<div class="album-grid">${albumsData.map((album, index) => {
        const cover = album.songs.find(song => song.pictureUrl);
        return `<button class="album-card" type="button" data-album-index="${index}">
          ${cover ? `<img src="${escapeHtml(cover.pictureUrl)}" alt="">` : '<div class="album-cover">🎵</div>'}
          <strong>${escapeHtml(album.name)}</strong>
          <span>${album.songs.length} song${album.songs.length === 1 ? '' : 's'}</span>
        </button>`;
      }).join('')}</div>`
    : '<p class="empty">No song albums yet. Create mein Song select karke Album name likhein.</p>';
  document.querySelectorAll('[data-album-index]').forEach(btn => {
    btn.onclick = () => openAlbum(albumsData[Number(btn.dataset.albumIndex)]);
  });
}
function openAlbum(album) {
  currentAlbum = album;
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  ['home', 'explore', 'create', 'reels', 'album', 'edit', 'status-create', 'create-group', 'group', 'settings', 'notifications', 'chat', 'camera', 'live', 'wallet', 'profile', 'userprofile'].forEach(page => {
    $('page-' + page).classList.toggle('hidden', page !== 'album');
  });
  $('albumTitle').textContent = '🎵 ' + album.name;
  $('albumSongs').innerHTML = album.songs.map((song, index) => `
    <div class="card album-song">
      ${song.pictureUrl ? `<img src="${escapeHtml(song.pictureUrl)}" alt="">` : '<div class="avatar">🎵</div>'}
      <div class="grow">
        <strong>${index + 1}. ${escapeHtml(song.title)}</strong>
        <div class="muted">@${escapeHtml(song.author.username)}</div>
        <audio class="album-audio" src="${escapeHtml(song.audioUrl)}" controls preload="metadata"></audio>
      </div>
    </div>`).join('');
}
$('albumBackBtn').onclick = () => document.querySelector('[data-page="explore"]').click();
$('albumPlayAllBtn').onclick = () => {
  const audios = [...document.querySelectorAll('.album-audio')];
  if (!audios.length) return;
  audios.forEach((audio, index) => {
    audio.onended = () => { if (audios[index + 1]) audios[index + 1].play(); };
  });
  audios[0].play();
};

async function loadExplore() {
  loadGroups();
  try {
    const [usersData, postsData, albums] = await Promise.all([
      api('/api/users'),
      api('/api/posts?limit=60'),
      api('/api/albums'),
    ]);
    exploreUsersData = usersData.users;
    explorePostsData = postsData.posts;
    albumsData = albums.albums;
    renderAlbums();
    renderExplore();
    try {
      const songsData = await api('/api/songs');
      const songs = [...songsData.songs].sort((a,b)=>(b.likes||0)-(a.likes||0)).slice(0,20);
      $('trendingSongs').innerHTML = songs.length ? songs.map(song => `<div class="card song-card">
        <div class="song-disc">🎵</div><strong>${escapeHtml(song.title)}</strong>
        <span class="muted">${escapeHtml(song.category || 'General')}${song.albumName ? ' · ' + escapeHtml(song.albumName) : ''}</span>
        <audio src="${escapeHtml(song.audioUrl)}" controls preload="metadata"></audio></div>`).join('')
        : '<p class="empty">Songs upload hote jayenge, library barhti jayegi.</p>';
    } catch {}
  } catch { /* not logged in */ }
}

$('searchInput').addEventListener('input', renderExplore);

// ---------- Profile / security ----------
// Who viewed your profile: pehle kuch IDs, More/See all par tamam IDs.
// profileViews kul views hain (repeat view bhi ginna jata hai), list mein
// har banda ek dafa aata hai — is liye heading ke neeche dono number saaf.
const PROFILE_VIEWERS_FIRST = 5;
function profileViewerRowHtml(v) {
  return '<div class="live-fan-member">' +
    (v.profilePicUrl ? '<img src="' + escapeHtml(v.profilePicUrl) + '" alt="" onerror="this.outerHTML=\'<span class=&quot;live-fan-initial&quot;>' + escapeHtml((v.name || 'H')[0].toUpperCase()) + '</span>\'">'
      : '<span class="live-fan-initial">' + escapeHtml((v.name || 'H')[0].toUpperCase()) + '</span>') +
    '<div><strong>' + escapeHtml(v.name || v.username) + (v.verified ? ' ☑️' : '') + '</strong>' +
    '<small>@' + escapeHtml(v.username) + (v.viewedAt ? ' · ' + escapeHtml(new Date(v.viewedAt).toLocaleString()) : '') + '</small></div>' +
    '<button type="button" data-user-profile="' + escapeHtml(v.id) + '">' + escapeHtml(t('profile')) + '</button></div>';
}
function profileViewersHtml(viewers, totalViews) {
  viewers = viewers || [];
  if (!viewers.length) return '<p class="empty">' + escapeHtml(t('noProfileViewers')) + '</p>';
  const first = viewers.slice(0, PROFILE_VIEWERS_FIRST);
  const rest = viewers.slice(PROFILE_VIEWERS_FIRST);
  let html = '';
  if (totalViews != null) {
    html += '<p class="muted profile-viewers-count">' +
      escapeHtml(t('viewsPeople').replace('{views}', totalViews).replace('{people}', viewers.length)) + '</p>';
  }
  html += first.map(profileViewerRowHtml).join('');
  if (rest.length) {
    html += '<div class="profile-viewers-rest hidden">' + rest.map(profileViewerRowHtml).join('') + '</div>' +
      '<button type="button" class="profile-viewers-more" data-profile-viewers-more="' + rest.length + '">' +
      escapeHtml(t('seeAllViewers').replace('{n}', rest.length)) + '</button>';
  }
  return html;
}
document.addEventListener('click', e => {
  const btn = e.target.closest('[data-profile-viewers-more]');
  if (!btn) return;
  const rest = btn.parentElement.querySelector('.profile-viewers-rest');
  if (!rest) return;
  const opening = rest.classList.contains('hidden');
  rest.classList.toggle('hidden', !opening);
  btn.textContent = opening ? t('showLessViewers')
    : t('seeAllViewers').replace('{n}', btn.dataset.profileViewersMore);
});

// Admin stats (owner only, v98): total users, aaj ke naye users,
// posts, videos — sirf owner account par Profile mein nazar aata hai.
async function loadAdminStats() {
  const box = $('adminStatsBox');
  if (!box) return;
  if (!me || !me.isOwnerAdmin) { box.classList.add('hidden'); box.innerHTML = ''; if (typeof loadAdminWallet === 'function') loadAdminWallet(); if (typeof loadAdminCoins === 'function') loadAdminCoins(); return; }
  if (typeof loadAdminWallet === 'function') loadAdminWallet();
  if (typeof loadAdminCoins === 'function') loadAdminCoins();
  try {
    const d = await api('/api/admin/stats');
    const cell = (num, label) => '<div class="admin-stat"><strong>' + fmtCount(num || 0) + '</strong><span>' + escapeHtml(label) + '</span></div>';
    let html = '<h3>' + escapeHtml(t('adminStatsTitle')) + '</h3><div class="admin-stats-grid">' +
      cell(d.totalUsers, t('totalUsersWord')) +
      cell(d.newUsersToday, t('newUsersToday')) +
      cell(d.newUsers7Days, t('newUsers7Days')) +
      cell(d.totalPosts, t('posts')) +
      cell(d.totalVideos, t('totalVideosWord')) +
      cell(d.totalReels, t('reels')) +
      cell(d.flaggedUsers, t('flaggedWord')) +
      '</div>';
    if (d.latestUsers && d.latestUsers.length) {
      html += '<h4 class="admin-latest-title">' + escapeHtml(t('latestUsersWord')) + '</h4>' +
        d.latestUsers.map(u => '<div class="live-fan-member"><span class="live-fan-initial">' +
          escapeHtml((u.name || 'H').trim().charAt(0).toUpperCase()) + '</span><div><strong>' +
          escapeHtml(u.name || u.username) + (u.verified ? ' ☑️' : '') + '</strong><small>@' +
          escapeHtml(u.username) + ' · ' + escapeHtml(t('joinedWord')) + ' ' +
          escapeHtml(new Date(u.createdAt).toLocaleDateString()) + '</small></div></div>').join('');
    }
    if (d.latestFlaggedUsers && d.latestFlaggedUsers.length) {
      html += '<h4 class="admin-latest-title">' + escapeHtml(t('flaggedSignups')) + '</h4>' +
        d.latestFlaggedUsers.map(u => '<div class="live-fan-member"><span class="live-fan-initial">🚫</span><div><strong>' +
          escapeHtml(u.name || u.username) + '</strong><small>@' + escapeHtml(u.username) + ' · ' +
          escapeHtml(u.risk || '') + ' · ' + escapeHtml(new Date(u.createdAt).toLocaleDateString()) + '</small></div></div>').join('');
    }
    box.innerHTML = html;
    box.classList.remove('hidden');
  } catch { box.classList.add('hidden'); }
}

function renderProfile() {
  if (!me) return;
  $('profileAvatar').textContent = (me.name || 'H')[0].toUpperCase();
  $('profileName').innerHTML = escapeHtml(me.name) + verifiedBadge(me);
  $('profileUsername').textContent = '@' + me.username;
  { const ib = $('profileInviteBadge'); if (ib) ib.innerHTML = inviteBadgeHtml(me); }
  renderProfileVerification();
  $('profileAvatar').classList.remove('invite-ring-gold', 'invite-ring-diamond', 'invite-ring-platinum', 'invite-ring-ruby');
  if (inviteRingClass(me)) $('profileAvatar').classList.add(inviteRingClass(me).trim());
  $('profileBio').textContent = me.bio || '';
  $('statPosts').textContent = me.posts;
  $('privateAccount').checked = !!me.privateAccount;
  // v97: purani DP/cover blocked storage se na aaye to H harf ke saath
  // saaf notice + dobara lagane ke button (nayi DP Tigris par jayegi).
  const legacyNotice = $('legacyDpCoverNotice');
  if (legacyNotice) legacyNotice.classList.add('hidden');
  const showLegacyNotice = () => { if (legacyNotice) legacyNotice.classList.remove('hidden'); };
  if (me.profilePicUrl) {
    $('profileAvatar').innerHTML = `<span class="avatar-initial">${escapeHtml((me.name || 'H').trim().charAt(0).toUpperCase())}</span><img src="${escapeHtml(me.profilePicUrl)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%"><span class="dp-camera">📷</span>`;
    const dpImg = $('profileAvatar').querySelector('img');
    if (dpImg) dpImg.onerror = () => { dpImg.remove(); showLegacyNotice(); };
  }
  {const ci=$('coverImg');ci.onerror=()=>{ci.style.display='none';showLegacyNotice();};if(me.coverUrl){ci.src=me.coverUrl;ci.style.display='block';}else{ci.removeAttribute('src');ci.style.display='none';}}
  $('statFollowers').textContent = me.followers;
  if ($('statProfileViews')) $('statProfileViews').textContent = formatCompactCount(me.profileViews || 0);
  const pvBox = $('profileViewersBox');
  if (pvBox) {
    pvBox.innerHTML = '<h3>' + escapeHtml(t('whoViewed')) + ' · ' + (me.profileViews || 0) + '</h3>' +
      profileViewersHtml(me.profileViewers || [], me.profileViews || 0);
  }
  loadAdminStats();
  $('statFollowing').textContent = me.following;
  $('editName').value = me.name;
  $('editBio').value = me.bio || '';
  $('profileContacts').textContent = 'Mobile: ' + me.mobile + ' · Email: ' + me.email;
  $('liveStatus').textContent = me.verified
    ? 'Live access will be enabled for eligible early users when streaming launches.'
    : 'You have ' + me.followers + ' followers. Early users keep lifetime Live access when streaming launches.';
}

let profilePostsSeq = 0;
async function loadProfilePosts() {
  const box = $('profilePosts');
  if (!box) return;
  const seq = ++profilePostsSeq;
  box.innerHTML = '<p class="empty">Loading posts...</p>';
  try {
    // v101: me abhi load na hua ho to khamoshi se wapas mat jao -
    // pehle profile lao, warna "Loading posts..." hamesha atki rehti thi.
    if (!me) await refreshMe();
    if (!me) throw new Error('Please log in first.');
    const data = await api('/api/posts?mine=1');
    if (seq !== profilePostsSeq) return; // purana jawab naye ko na kaate
    const mine = (data.posts || []).filter(p => p.author && p.author.id === me.id);
    ownProfilePosts = mine;
    ownProfileTab = 'all';
    renderProfileTabsInto('ownProfileTabs', mine, ownProfileTab, pickOwnProfileTab);
    renderProfileFeed(mine, 'all', 'profilePosts');
    $('statPosts').textContent = mine.length;
  } catch (err) {
    if (seq !== profilePostsSeq) return;
    box.innerHTML = '<p class="empty">' + escapeHtml(t('postsLoadFail')) + escapeHtml(err.message) +
      '</p><button type="button" class="secondary" id="profilePostsRetry">' + escapeHtml(t('retryWord')) + '</button>';
    const retry = $('profilePostsRetry');
    if (retry) retry.onclick = () => loadProfilePosts();
  }
}
async function refreshMe() {
  try { const data = await api('/api/me'); me = data.user; renderProfile(); } catch (err) { if (!me) leaveApp(); else $('securityMessage').textContent = t('profileRefreshFail') + err.message; }
}


// DP par click: Camera / Gallery / Files
let photoTarget = 'dp';
$('profileAvatar').onclick = () => { photoTarget = 'dp'; $('photoOptionsTitle').textContent = 'Profile picture'; $('dpOptions').classList.remove('hidden'); };
$('coverPhotoBtn').onclick = () => { photoTarget = 'cover'; $('photoOptionsTitle').textContent = 'Cover photo'; $('dpOptions').classList.remove('hidden'); };
document.querySelectorAll('[data-dp-source]').forEach(btn => {
  btn.onclick = () => {
    const source = btn.dataset.dpSource;
    $('dpOptions').classList.add('hidden');
    if (source === 'camera') $('dpCameraInput').click();
    if (source === 'gallery') $('dpGalleryInput').click();
    if (source === 'files') $('dpFilesInput').click();
  };
});
async function chooseProfilePicture(file) {
  if (!file) return;
  setUploadRetry(() => chooseProfilePicture(file));
  const transfer = new DataTransfer();
  transfer.items.add(file);
  const url = URL.createObjectURL(file);
  if (photoTarget === 'cover') {
    $('coverInput').files = transfer.files;
    document.querySelector('.profile-card').style.backgroundImage = `linear-gradient(rgba(0,0,0,.35),rgba(0,0,0,.35)),url(${url})`;
    document.querySelector('.profile-card').style.backgroundSize = 'cover';
    document.querySelector('.profile-card').style.backgroundPosition = 'center';
    $('securityMessage').textContent='Cover photo save ho rahi hai...';try{const media=await uploadOneMedia(file,'Cover photo',{before:0,total:file.size});const data=await api('/api/profile',{method:'PATCH',body:{coverKey:media.key}});me=data.user;$('coverInput').value='';document.querySelector('.profile-card').style.backgroundImage='';renderProfile();$('securityMessage').textContent='Cover photo save ho gayi hai.';}catch(err){document.querySelector('.profile-card').style.backgroundImage='';renderProfile();$('securityMessage').textContent='Cover save nahi hui: '+err.message;}
  } else {
    $('profilePicInput').files = transfer.files;
    $('profileAvatar').innerHTML = `<img src="${url}" alt="DP preview" style="width:100%;height:100%;object-fit:cover;border-radius:50%"><span class="dp-camera">📷</span>`;
    $('securityMessage').textContent='DP save ho rahi hai...';try{const media=await uploadOneMedia(file,'Profile picture',{before:0,total:file.size});const data=await api('/api/profile',{method:'PATCH',body:{profilePicKey:media.key}});me=data.user;$('profilePicInput').value='';renderProfile();$('securityMessage').textContent='DP save ho gayi hai.';}catch(err){renderProfile();$('securityMessage').textContent='DP save nahi hui: '+err.message;}
  }
}
['dpCameraInput','dpGalleryInput','dpFilesInput'].forEach(id => {
  $(id).addEventListener('change', e => chooseProfilePicture(e.target.files[0]));
});

$('profileForm').onsubmit = async (e) => {
  e.preventDefault();
  setUploadRetry(() => $('profileForm').requestSubmit());
  try {
    const body = { name: $('editName').value, bio: $('editBio').value, privateAccount: $('privateAccount').checked };
    const progress = { before: 0, total: 1 };
    if ($('profilePicInput').files[0]) {
      const media = await uploadOneMedia($('profilePicInput').files[0], 'Profile picture', progress);
      body.profilePicKey = media.key;
    }
    if ($('coverInput').files[0]) {
      const media = await uploadOneMedia($('coverInput').files[0], 'Cover photo', progress);
      body.coverKey = media.key;
    }
    const data = await api('/api/profile', { method: 'PATCH', body });
    me = data.user; renderProfile();
    $('securityMessage').textContent = 'Profile saved.';
  } catch (err) { $('securityMessage').textContent = err.message; }
};

$('changePasswordForm').onsubmit = async (e) => {
  e.preventDefault();
  try {
    const data = await api('/api/password/change', { method: 'POST', body: {
      oldPassword: $('oldPassword').value, newPassword: $('newPassword').value } });
    e.target.reset();
    $('securityMessage').textContent = 'Password changed.';
    if (data.recoveryCode) {
      alert('Password changed. Your NEW recovery code is: ' + data.recoveryCode +
        '\nWrite it in a safe place. Purana recovery code ab nahi chalega.');
    }
  } catch (err) { $('securityMessage').textContent = err.message; }
};

$('logoutBtn').onclick = async () => {
  try { await api('/api/logout', { method: 'POST', body: {} }); } catch { /* already out */ }
  leaveApp();
};

$('deleteAccountBtn').onclick = async () => {
  const password = prompt('Account delete karne ke liye apna password likhein:');
  if (!password) return;
  try {
    await api('/api/account', { method: 'DELETE', body: { password } });
    alert('Account deleted.');
    leaveApp();
  } catch (err) { $('securityMessage').textContent = err.message; }
};

// ---------- Download / install app ----------
let deferredInstallPrompt = null;
const downloadAppButtons = [$('downloadAppBtn'), $('downloadAppTopBtn')].filter(Boolean);

function isInstalledApp() {
  return window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
}

function updateDownloadAppButtons() {
  const installed = isInstalledApp();
  downloadAppButtons.forEach(btn => btn.classList.toggle('hidden', installed));
  if (installed && $('downloadAppHint')) {
    $('downloadAppHint').textContent = 'HARIZA SOCIAL app is already installed on this device.';
  }
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  updateDownloadAppButtons();
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  updateDownloadAppButtons();
});

async function downloadApp() {
  if (isInstalledApp()) {
    alert('HARIZA SOCIAL app is already installed on this device.');
    updateDownloadAppButtons();
    return;
  }

  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice.catch(() => null);
    deferredInstallPrompt = null;
    if (choice && choice.outcome === 'accepted' && $('downloadAppHint')) {
      $('downloadAppHint').textContent = 'Installing HARIZA SOCIAL...';
    }
    return;
  }

  const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
  const instructions = isIos
    ? t('installIos')
    : t('installAndroid');
  if ($('downloadAppHint')) $('downloadAppHint').textContent = instructions;
  alert(instructions);
}

downloadAppButtons.forEach(btn => { btn.onclick = downloadApp; });

// ---------- Start ----------
(function init() {
  applyTheme(localStorage.getItem('hariza-theme') === 'dark'
    ? 'navy'
    : localStorage.getItem('hariza-theme'));
  applyLanguage(localStorage.getItem('hariza-lang') || 'en');
  updateDownloadAppButtons();
  if (token) {
    $('authView').classList.add('hidden');$('appView').classList.remove('hidden');
    if (!new URLSearchParams(location.search).get('live')) showOnlyPage('reels');
    api('/api/me').then(data => enterApp(data.user)).catch(() => leaveApp());
  }
  // Installable app (PWA) support: register the service worker.
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }
})();

// ---------- Wallet (v117 deposit/withdrawal + admin approval) ----------
// wallet state upar (v125) declare hai.
function walletTileBonus(coins) {
  const tile = walletDepositTiles.find(x => x.coins === coins);
  return tile ? Number(tile.bonusCoins || 0) : 0;
}
function renderWalletTiles() {
  const box = $('walletTiles');
  if (!box) return;
  const isDeposit = !$('walletKind') || $('walletKind').value === 'deposit';
  box.classList.toggle('hidden', !isDeposit);
  if ($('walletTilesTitle')) $('walletTilesTitle').classList.toggle('hidden', !isDeposit);
  if ($('walletTileHint')) $('walletTileHint').classList.toggle('hidden', !isDeposit);
  box.innerHTML = walletDepositTiles.map(tile =>
    '<button type="button" class="wallet-tile' + (walletSelectedTile === tile.coins ? ' selected' : '') + '" data-wallet-tile="' + tile.coins + '" title="' + fmtCoinsExact(tile.coins) + ' ' + escapeHtml(t('walletCoinsWord')) + ' + ' + fmtCoinsExact(tile.bonusCoins) + ' ' + escapeHtml(t('walletFreeCoins')) + '">' +
    '<span class="wallet-tile-gift">🎁</span>' +
    '<span class="wallet-tile-coins">' + fmtCoins(tile.coins) + ' ' + escapeHtml(t('walletCoinsWord')) + '</span>' +
    '<span class="wallet-tile-free">🎁 +' + fmtCoins(tile.bonusCoins) + ' ' + escapeHtml(t('walletFreeCoins')) + '</span>' +
    '<span class="wallet-tile-price">Rs ' + Number(tile.amountPkr).toLocaleString() + '</span>' +
    '</button>').join('');
  box.querySelectorAll('[data-wallet-tile]').forEach(btn => {
    btn.onclick = () => selectWalletTile(Number(btn.dataset.walletTile));
  });
  renderWalletPaymentVisibility();
}
function renderWalletPaymentVisibility() {
  const section = $('walletPaymentSection');
  if (!section) return;
  const isDeposit = !$('walletKind') || $('walletKind').value === 'deposit';
  section.classList.toggle('hidden', isDeposit && !walletSelectedTile);
}
function selectWalletTile(coins) {
  walletSelectedTile = coins;
  if ($('walletKind')) $('walletKind').value = 'deposit';
  if ($('walletAmount')) $('walletAmount').value = coins;
  renderWalletTiles();
  renderWalletMethodOptions();
  renderWalletRsHint();
  const section = $('walletPaymentSection');
  if (section) section.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function walletStatusLabel(status) {
  if (status === 'approved') return t('walletStatusApproved');
  if (status === 'paid') return t('walletStatusPaid');
  if (status === 'rejected') return t('walletStatusRejected');
  return t('walletStatusPending');
}
function walletMethodById(id) { return walletPaymentMethods.find(m => m.id === id) || null; }
function renderWalletMethodOptions() {
  const kind = $('walletKind').value;
  const sel = $('walletMethod');
  const prev = sel.value;
  const methods = walletPaymentMethods.filter(m => kind === 'deposit' ? m.depositEnabled : m.withdrawEnabled);
  sel.innerHTML = methods.map(m => '<option value="' + escapeHtml(m.id) + '">' + escapeHtml(m.id === 'bank' ? t('bankAnyLabel') : m.label) + '</option>').join('');
  if (methods.some(m => m.id === prev)) sel.value = prev;
  renderWalletMethodInfo();
}
function renderWalletMethodInfo() {
  const kind = $('walletKind').value;
  const m = walletMethodById($('walletMethod').value);
  const info = $('walletMethodInfo');
  const isBinanceUid = m && m.id === 'binance_uid';
  const isBinanceUsdt = m && m.id === 'binance_btc';
  const isBinance = isBinanceUid || isBinanceUsdt;
  // Network select sirf USDT (TRC20) par; UID par network nahi hota.
  $('walletNetwork').classList.toggle('hidden', !isBinanceUsdt);
  $('walletTxnId').classList.toggle('hidden', kind !== 'deposit');
  $('walletTxnId').placeholder = t('walletTxnPlaceholder');
  $('walletAccountTitle').placeholder = t('walletTitlePlaceholder');
  $('walletAccount').placeholder = kind === 'deposit' ? t('walletYourSender') : t('walletYourReceiver');
  if (!m) { info.textContent = ''; return; }
  if (kind === 'withdraw') {
    info.textContent = (m.id === 'bank' ? t('bankAnyLabel') : m.label) + (isBinance ? ' · ' + t('walletBinanceWarn') : '');
    return;
  }
  // Deposit: Muhammad ka number/title config se; na ho to "number/address jald".
  let text = t('walletDepositTo') + ' ' + (m.id === 'bank' ? t('bankAnyLabel') : m.label) + ': ' +
    (isBinanceUid ? 'UID ' : '') +
    (m.accountReady ? m.account : t(isBinanceUsdt ? 'walletAddressSoon' : 'walletNumberSoon')) +
    (m.title ? ' · ' + t('walletNameWord') + ': ' + m.title : '');
  if (isBinanceUsdt) {
    text += ' · ' + t('walletNetworkWord') + ': ' + (m.network || 'TRC20') +
      ' · ⚠️ ' + t('walletBinanceWarn');
    if (m.network) $('walletNetwork').value = m.network;
  }
  if (isBinanceUsdt && m.accountReady) {
    // v118: QR + poora address + Copy button, jo scan chahe scan, jo copy chahe copy.
    info.innerHTML = '<div>' + escapeHtml(text) + '</div>' +
      '<div class="wallet-qr-box"><img class="wallet-qr" src="img/binance-usdt-qr.png?v=119" alt="Binance USDT (TRC20) QR" width="220" height="220">' +
      '<div class="wallet-qr-hint">' + escapeHtml(t('walletQrScan')) + '</div>' +
      '<div class="wallet-address" id="walletDepositAddress">' + escapeHtml(m.account) + '</div>' +
      '<button type="button" class="primary wallet-copy-btn" id="walletCopyAddressBtn">' + escapeHtml(t('walletCopyAddress')) + '</button></div>';
    $('walletCopyAddressBtn').onclick = async () => {
      const addr = m.account;
      try { await navigator.clipboard.writeText(addr); }
      catch {
        const ta = document.createElement('textarea');
        ta.value = addr; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch {}
        ta.remove();
      }
      $('walletCopyAddressBtn').textContent = t('walletCopied');
    };
    return;
  }
  info.textContent = text;
}
function renderWalletRsHint() {
  const coins = Number($('walletAmount').value || 0);
  const isDeposit = $('walletKind') && $('walletKind').value === 'deposit';
  const bonus = isDeposit ? walletTileBonus(coins) : 0;
  $('walletRsHint').textContent = coins > 0
    ? coins.toLocaleString() + ' ' + t('coinsWord') + ' = Rs ' + (coins / 10).toLocaleString() +
      (bonus ? ' · 🎁 +' + bonus.toLocaleString() + ' ' + t('walletFreeCoins') + ' · ' + t('walletTotalWord') + ' ' + (coins + bonus).toLocaleString() + ' ' + t('coinsWord') : '')
    : '';
}
async function loadWallet() {
  renderWalletTiles();
  if (walletLoadPromise) return walletLoadPromise;
  walletLoadPromise = (async () => {
  try {
    const data = await api('/api/wallet');
    walletPaymentMethods = data.paymentMethods || [];
    if (Array.isArray(data.depositTiles) && data.depositTiles.length) walletDepositTiles = data.depositTiles;
    renderWalletTiles();
    setCoinBalances(data.coins);
    if ($('walletBalance')) { $('walletBalance').textContent = fmtCoinsExact(data.balancePkr); $('walletBalance').title = fmtCoinsExact(data.balancePkr); }
    if ($('liveBalance')) { $('liveBalance').textContent = fmtCoins(data.balancePkr); $('liveBalance').title = fmtCoinsExact(data.balancePkr); }
    renderWalletMethodOptions();
    renderWalletRsHint();
    $('walletRequests').innerHTML = data.requests.length ? data.requests.map(r =>
      '<div class="card"><strong>' + (r.kind === 'withdraw' ? t('withdrawalWord') : t('depositWord')) + ' · ' +
      escapeHtml(r.method === 'bank' ? t('bankAnyLabel') : (r.methodLabel || r.method)) + '</strong><div>' +
      escapeHtml(r.coins || ((r.amount || 0) * 10)) + ' ' + escapeHtml(t('coinsWord')) + (Number(r.bonusCoins || 0) ? ' · 🎁 +' + escapeHtml(r.bonusCoins) + ' ' + escapeHtml(t('walletFreeCoins')) + ' · ' + escapeHtml(t('walletTotalWord')) + ' ' + escapeHtml(Number(r.coins || 0) + Number(r.bonusCoins || 0)) + ' ' + escapeHtml(t('coinsWord')) : '') + ' = Rs ' + escapeHtml(r.amountPkr || r.amount || 0) +
      ' · ' + escapeHtml(walletStatusLabel(r.status)) +
      (r.createdAt ? ' · ' + escapeHtml(new Date(r.createdAt).toLocaleString()) : '') +
      (r.transactionId ? '<br>Txn: ' + escapeHtml(r.transactionId) : '') +
      (r.network ? '<br>' + escapeHtml(t('walletNetworkWord')) + ': ' + escapeHtml(r.network) : '') +
      '</div></div>').join('')
      : '<p class="empty">' + escapeHtml(t('walletNoRequests')) + '</p>';
    if ($('walletMessage')) $('walletMessage').textContent = '';
  } catch (err) {
    if ($('walletMessage')) $('walletMessage').textContent = err.message;
    $('walletRequests').innerHTML = '<p class="empty">' + escapeHtml(err.message) + '</p><button type="button" class="secondary" id="walletRetryBtn">' + escapeHtml(t('retryWord')) + '</button>';
    const retry = $('walletRetryBtn'); if (retry) retry.onclick = () => loadWallet();
  } finally { walletLoadPromise = null; }
  })();
  return walletLoadPromise;
}
function openWallet() {
  try { if (typeof closeLiveSheets === 'function') closeLiveSheets(); } catch {}
  try { pauseAllReels(); } catch {}
  showOnlyPage('wallet');
  const page = $('page-wallet');
  if (page) page.classList.remove('hidden');
  document.body.classList.remove('profile-focus');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  window.scrollTo(0, 0);
  renderWalletTiles();
  if ($('walletMessage')) $('walletMessage').textContent = t('walletLoading');
  loadWallet();
}
// v125: ek delegated handler har wallet entry ke liye (header, Live,
// Profile, side nav). Direct onclick par bharosa nahi; bubble click
// hamesha yahan aayega chahe button baad mein render ho.
document.addEventListener('click', (e) => {
  const btn = e.target.closest('#walletBtn, #liveWalletBtn, [data-open-wallet]');
  if (!btn) return;
  e.preventDefault();
  openWallet();
});
$('walletKind').onchange = () => { renderWalletTiles(); renderWalletMethodOptions(); renderWalletRsHint(); };
$('walletMethod').onchange = renderWalletMethodInfo;
$('walletAmount').oninput = () => { const v = Number($('walletAmount').value || 0); walletSelectedTile = walletTileBonus(v) ? v : 0; renderWalletTiles(); renderWalletRsHint(); };
$('walletForm').onsubmit = async (e) => {
  e.preventDefault();
  try {
    const data = await api('/api/wallet/request', { method:'POST', body:{
      kind: $('walletKind').value, method: $('walletMethod').value,
      coins: Number($('walletAmount').value), account: $('walletAccount').value,
      accountTitle: $('walletAccountTitle').value, transactionId: $('walletTxnId').value,
      network: $('walletNetwork').value } });
    $('walletMessage').textContent = localizeServerMessage(data.message);
    e.target.reset(); walletSelectedTile = 0; renderWalletTiles(); loadWallet();
  } catch (err) { $('walletMessage').textContent = err.message; }
};

// Admin deposit/withdrawal (sirf owner, Profile mein Admin stats ke neeche).
function adminWalletRowHtml(r, withButtons) {
  return '<div class="card"><strong>' + (r.kind === 'withdraw' ? '💸 ' + t('withdrawalWord') : '💳 ' + t('depositWord')) + ' · ' +
    escapeHtml(r.method === 'bank' ? t('bankAnyLabel') : (r.methodLabel || r.method)) + '</strong><div>' +
    escapeHtml(r.userName || '') + ' (@' + escapeHtml(r.username || '') + ')<br>' +
    escapeHtml(r.coins) + ' ' + escapeHtml(t('coinsWord')) + (Number(r.bonusCoins || 0) ? ' · 🎁 +' + escapeHtml(r.bonusCoins) + ' ' + escapeHtml(t('walletFreeCoins')) + ' · ' + escapeHtml(t('walletTotalWord')) + ' ' + escapeHtml(Number(r.coins || 0) + Number(r.bonusCoins || 0)) + ' ' + escapeHtml(t('coinsWord')) : '') + ' = Rs ' + escapeHtml(r.amountPkr) + ' · ' + escapeHtml(walletStatusLabel(r.status)) +
    '<br>' + escapeHtml(r.account || '') + (r.accountTitle ? ' · ' + escapeHtml(r.accountTitle) : '') +
    (r.transactionId ? '<br>Txn: ' + escapeHtml(r.transactionId) : '') +
    (r.network ? '<br>' + escapeHtml(t('walletNetworkWord')) + ': ' + escapeHtml(r.network) : '') +
    (r.createdAt ? '<br>' + escapeHtml(new Date(r.createdAt).toLocaleString()) : '') + '</div>' +
    (withButtons
      ? '<button type="button" class="primary" data-wallet-decide="approve" data-wallet-req="' + escapeHtml(r.id) + '">' + escapeHtml(t('approveWord')) + '</button> ' +
        '<button type="button" class="secondary" data-wallet-decide="reject" data-wallet-req="' + escapeHtml(r.id) + '">' + escapeHtml(t('rejectWord')) + '</button>'
      : '') + '</div>';
}
async function loadAdminWallet() {
  const box = $('adminWalletBox');
  if (!box) return;
  if (!me || !me.isOwnerAdmin) { box.classList.add('hidden'); box.innerHTML = ''; return; }
  try {
    const d = await api('/api/admin/wallet-requests');
    let html = '<h3>' + escapeHtml(t('adminWalletTitle')) + '</h3>' +
      '<h4 class="admin-latest-title">' + escapeHtml(t('adminWalletPending')) + ' (' + d.pending.length + ')</h4>' +
      (d.pending.length ? d.pending.map(r => adminWalletRowHtml(r, true)).join('')
        : '<p class="empty">' + escapeHtml(t('adminWalletNone')) + '</p>');
    if (d.recent && d.recent.length) {
      html += '<h4 class="admin-latest-title">' + escapeHtml(t('adminWalletRecent')) + '</h4>' +
        d.recent.map(r => adminWalletRowHtml(r, false)).join('');
    }
    box.innerHTML = html;
    box.classList.remove('hidden');
  } catch { box.classList.add('hidden'); }
}
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-wallet-decide]');
  if (!btn) return;
  // Paisay wala faisla: pehli tap par confirm, doosri tap par amal.
  if (!btn.dataset.armed) {
    btn.dataset.armed = '1';
    btn.textContent = t('confirmTapAgain');
    setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; loadAdminWallet(); } }, 4000);
    return;
  }
  btn.disabled = true;
  try {
    await api('/api/admin/wallet-requests/' + encodeURIComponent(btn.dataset.walletReq) + '/' + btn.dataset.walletDecide,
      { method: 'POST', body: {} });
  } catch (err) { alert(err.message); }
  loadAdminWallet();
  loadWallet();
});

// v124 Admin coins (sirf owner, Profile mein Admin stats ke neeche):
// username + add/remove + amount + wajah, pehli tap confirm summary,
// doosri tap amal. Recent audit record bhi yahin nazar aata hai.
function adminCoinRowHtml(a) {
  const added = a.action === 'add';
  return '<div class="card"><strong>' + (added ? '➕ ' : '➖ ') +
    escapeHtml(Number(a.coins || 0).toLocaleString()) + ' ' + escapeHtml(t('coinsWord')) + ' ' +
    escapeHtml(added ? t('adminCoinsAddedWord') : t('adminCoinsRemovedWord')) + ' · @' +
    escapeHtml(a.targetUsername || '') + '</strong><div>' +
    escapeHtml(t('adminCoinsBalance')) + ': ' + escapeHtml(Number(a.balanceBefore || 0).toLocaleString()) +
    ' → ' + escapeHtml(Number(a.balanceAfter || 0).toLocaleString()) + ' ' + escapeHtml(t('coinsWord')) +
    (a.reason ? '<br>' + escapeHtml(t('adminCoinsReason')) + ': ' + escapeHtml(a.reason) : '') +
    '<br>' + escapeHtml(t('adminCoinsBy')) + ' @' + escapeHtml(a.adminUsername || '') +
    (a.createdAt ? ' · ' + escapeHtml(new Date(a.createdAt).toLocaleString()) : '') +
    '</div></div>';
}
async function loadAdminCoins() {
  const box = $('adminCoinsBox');
  if (!box) return;
  if (!me || !me.isOwnerAdmin) { box.classList.add('hidden'); box.innerHTML = ''; return; }
  // Form pehle render karo taake slow jawab par bhi button nazar aaye;
  // recent record jawab aane par neeche jud jata hai.
  if (!box.dataset.rendered) {
    box.innerHTML = '<h3>' + escapeHtml(t('adminCoinsTitle')) + '</h3>' +
      '<p class="hint">' + escapeHtml(t('adminCoinsHint')) + '</p>' +
      '<label class="hint">' + escapeHtml(t('adminCoinsUsername')) + '</label>' +
      '<input id="adminCoinsUsername" type="text" placeholder="@username" autocomplete="off">' +
      '<label class="hint">' + escapeHtml(t('adminCoinsAction')) + '</label>' +
      '<select id="adminCoinsAction"><option value="add">' + escapeHtml(t('adminCoinsAdd')) +
      '</option><option value="remove">' + escapeHtml(t('adminCoinsRemove')) + '</option></select>' +
      '<label class="hint">' + escapeHtml(t('adminCoinsAmount')) + '</label>' +
      '<input id="adminCoinsAmount" type="number" min="1" max="10000000" step="1" inputmode="numeric" placeholder="100">' +
      '<label class="hint">' + escapeHtml(t('adminCoinsReason')) + '</label>' +
      '<input id="adminCoinsReason" type="text" maxlength="200" placeholder="' +
      escapeHtml(t('adminCoinsReasonPh')) + '">' +
      '<button type="button" class="primary" id="adminCoinsSubmit">' +
      escapeHtml(t('adminCoinsSubmit')) + '</button>' +
      '<p class="muted" id="adminCoinsMessage"></p>' +
      '<div id="adminCoinsRecent"></div>';
    box.dataset.rendered = '1';
    const submit = $('adminCoinsSubmit');
    if (submit) submit.onclick = submitAdminCoins;
    ['adminCoinsUsername', 'adminCoinsAction', 'adminCoinsAmount', 'adminCoinsReason'].forEach(id => {
      const el = $(id);
      if (el) el.addEventListener('input', () => {
        const btn = $('adminCoinsSubmit');
        if (btn && btn.dataset.armed) { delete btn.dataset.armed; btn.textContent = t('adminCoinsSubmit'); }
      });
    });
  }
  box.classList.remove('hidden');
  try {
    const d = await api('/api/admin/coins');
    const recent = $('adminCoinsRecent');
    if (recent) {
      recent.innerHTML = '<h4 class="admin-latest-title">' + escapeHtml(t('adminCoinsRecent')) + '</h4>' +
        ((d.adjustments && d.adjustments.length)
          ? d.adjustments.map(adminCoinRowHtml).join('')
          : '<p class="empty">' + escapeHtml(t('adminCoinsNone')) + '</p>');
    }
  } catch (err) {
    const recent = $('adminCoinsRecent');
    if (recent) recent.innerHTML = '<p class="empty">' + escapeHtml(err.message) + '</p>';
  }
}
async function submitAdminCoins() {
  const btn = $('adminCoinsSubmit');
  const msg = $('adminCoinsMessage');
  if (!btn) return;
  const username = ($('adminCoinsUsername').value || '').trim().replace(/^@+/, '');
  const action = $('adminCoinsAction').value === 'remove' ? 'remove' : 'add';
  const coins = Number($('adminCoinsAmount').value);
  const reason = ($('adminCoinsReason').value || '').trim();
  // Paisay wala amal: pehli tap par summary confirm, doosri tap par amal.
  if (!btn.dataset.armed) {
    btn.dataset.armed = '1';
    btn.textContent = t('adminCoinsConfirmSummary')
      .replace('{action}', action === 'add' ? t('adminCoinsAdd') : t('adminCoinsRemove'))
      .replace('{coins}', Number.isFinite(coins) ? coins.toLocaleString() : '')
      .replace('{dir}', action === 'add' ? t('adminCoinsToWord') : t('adminCoinsFromWord'))
      .replace('{username}', username);
    if (msg) msg.textContent = '';
    setTimeout(() => {
      if (btn.isConnected && btn.dataset.armed) {
        delete btn.dataset.armed; btn.textContent = t('adminCoinsSubmit');
      }
    }, 6000);
    return;
  }
  delete btn.dataset.armed;
  btn.disabled = true;
  try {
    const data = await api('/api/admin/coins', { method: 'POST',
      body: { username, action, coins, reason, confirm: true } });
    if (msg) msg.textContent = '✅ ' + localizeServerMessage(data.message || '');
    // Apni hi ID (official/personal) ho to header/wallet balance foran update.
    if (me && data.username === me.username) {
      setCoinBalances(data.coins);
    }
    $('adminCoinsAmount').value = '';
    $('adminCoinsReason').value = '';
    loadAdminCoins();
    if (typeof loadWallet === 'function') loadWallet();
  } catch (err) {
    if (msg) msg.textContent = err.message;
  } finally {
    btn.disabled = false;
    btn.textContent = t('adminCoinsSubmit');
  }
}

// ---------- Chat, audio & video calls ----------
let chatUser=null, chatTimer=null, callPc=null, callStream=null, pendingOffer=null, callSince=new Date().toISOString(),ringTimer=null,ringCtx=null,pendingIce=[],seenSignals=new Set();
function renderChatUsers(users,query){
  const empty = query
    ? '<p class="muted">' + escapeHtml(t('chatEmptySearch')) + '</p>'
    : '<p class="muted">' + escapeHtml(t('chatEmpty')) + '</p>';
  $('chatUsers').innerHTML=users.length?users.map(u=>{const gi=statusGroups.findIndex(g=>g.author.id===u.id);const has=gi>=0;const dp=u.profilePicUrl?`<img src="${escapeHtml(u.profilePicUrl)}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`:`<span style="font-size:22px;font-weight:bold">${escapeHtml((u.name||'H')[0].toUpperCase())}</span>`;return `<div style="display:flex;align-items:center;gap:12px;padding:10px;border-bottom:1px solid rgba(255,255,255,.12)"><button type="button" data-dp-status="${gi}" style="width:56px;height:56px;border-radius:50%;padding:3px;background:${has?'linear-gradient(45deg,#25d366,#d4af37)':'#334'};border:none"><span style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;border-radius:50%;overflow:hidden;background:#16305e;color:#fff">${dp}</span></button><button type="button" data-chat-user="${u.id}" data-chat-name="${escapeHtml(u.name)}" data-chat-pic="${escapeHtml(u.profilePicUrl||'')}" style="flex:1;text-align:left;background:none;border:none;color:inherit"><strong>${escapeHtml(u.name)}</strong></button></div>`}).join(''):empty;
  document.querySelectorAll('[data-chat-user]').forEach(b=>b.onclick=()=>startChat(b.dataset.chatUser,b.dataset.chatName,b.dataset.chatPic));
  document.querySelectorAll('[data-dp-status]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.dpStatus);if(i>=0)openStatusViewer(i,0)});
}
async function loadChatUsers(query){
  const q=(query||'').trim();
  const data=await api('/api/messenger/users'+(q?'?q='+encodeURIComponent(q):''));
  // Defense in depth: server already returns followers only.
  const users=(data.users||[]).filter(u=>me&&u.id!==me.id);
  renderChatUsers(users,q);
}
function showChatListState(){const p=$('page-chat');if(p){p.classList.remove('chat-open');p.classList.remove('chat-settings-open')}if($('chatBox'))$('chatBox').classList.add('hidden');if($('chatListCard'))$('chatListCard').classList.remove('hidden');if($('chatSettingsPage'))$('chatSettingsPage').classList.add('hidden');stopTonePreview()}
function showConversationState(name,pic){const p=$('page-chat');if(p){p.classList.add('chat-open');p.classList.remove('chat-settings-open')}if($('chatListCard'))$('chatListCard').classList.add('hidden');$('chatBox').classList.remove('hidden');if($('chatSettingsPage'))$('chatSettingsPage').classList.add('hidden');if($('emojiPicker'))$('emojiPicker').classList.add('hidden');$('chatWithName').textContent=name||'Chat';const dp=$('chatWithDp');if(dp)dp.innerHTML=pic?`<img src="${escapeHtml(pic)}" alt="">`:escapeHtml(((name||'H')[0]||'H').toUpperCase());if($('chatWithStatus'))$('chatWithStatus').textContent=''}
async function openChat(){
  showOnlyPage('chat');
  showChatListState();
  try{
    const st=await api('/api/statuses').catch(()=>({statuses:[]}));
    statusesData=st.statuses||[]; const groups=new Map(); statusesData.forEach(x=>{if(!groups.has(x.author.id))groups.set(x.author.id,{author:x.author,statuses:[]});groups.get(x.author.id).statuses.push(x)}); statusGroups=[...groups.values()];
    await loadChatUsers($('chatSearchInput')?$('chatSearchInput').value:'');
  }catch(e){$('chatUsers').innerHTML='<p class="muted">Users could not load.</p>'}
}
let chatSearchTimer=null;
if($('chatSearchInput'))$('chatSearchInput').oninput=e=>{clearTimeout(chatSearchTimer);const v=e.target.value;chatSearchTimer=setTimeout(()=>{loadChatUsers(v).catch(()=>{$('chatUsers').innerHTML='<p class="muted">Users could not load.</p>'})},250)};
async function startChat(id,name,pic){chatUser={id,name,pic:pic||''};lastChatMsgId=null;showConversationState(name,pic);applyChatPrefs();await loadChatMessages();clearInterval(chatTimer);chatTimer=setInterval(loadChatMessages,3000)}
if($('chatBackBtn'))$('chatBackBtn').onclick=()=>{clearInterval(chatTimer);chatTimer=null;showChatListState();loadChatUsers($('chatSearchInput')?$('chatSearchInput').value:'').catch(()=>{})};
async function loadChatMessages(){if(!chatUser)return;try{const d=await api('/api/messages/'+chatUser.id);if($('chatWithStatus'))$('chatWithStatus').textContent=d.online?'Online':'';maybePlayMessageTone(d.messages||[]);$('chatMessages').innerHTML=d.messages.map(m=>{const mine=m.senderId===me.id;const tick=mine?(m.read?'<span style="color:#25d366;font-weight:bold">✓✓</span>':d.online?'<span style="color:#9fb3d9">✓✓</span>':'<span style="color:#9fb3d9">✓</span>'):'';const canEdit=mine&&Date.now()-new Date(m.createdAt)<900000;return `<div style="text-align:${mine?'right':'left'};margin:6px 0"><span style="display:inline-block;padding:8px 12px;border-radius:16px;background:${mine?'#d4af37':'#16305e'};color:${mine?'#071633':'#fff'}">${escapeHtml(m.text)} ${tick}${m.editedAt?' <small>(edited)</small>':''}</span>${canEdit?` <button type="button" onclick="editChatMessage('${m.id}')">✏️</button>`:''}</div>`}).join('')||'<p class="muted">Send the first message.</p>';$('chatMessages').scrollTop=999999}catch(err){$('chatMessages').innerHTML='<p class="muted">'+escapeHtml(err.message||'Messages could not be loaded.')+'</p>'}}
async function editChatMessage(id){const text=prompt('Edit message (within 15 minutes only):');if(!text)return;try{await api('/api/messages/'+id,{method:'PATCH',body:{text}});loadChatMessages()}catch(e){alert(e.message)}}
$('chatForm').onsubmit=async e=>{e.preventDefault();if(!chatUser)return;const text=$('chatInput').value.trim();if(!text)return;$('chatInput').value='';try{await api('/api/messages/'+chatUser.id,{method:'POST',body:{text}});loadChatMessages()}catch(err){$('chatInput').value=text;alert(err.message||'Message could not be sent.')}};
let callState='idle',callPeerId=null,callOfferId=null,callTimeoutTimer=null,callIsVideo=false;
function mediaErrorMessage(err,video){
  const n=err&&err.name;
  if(n==='NotAllowedError'||n==='SecurityError')return (video?'Camera and microphone':'Microphone')+' permission was denied. Please allow permission in your browser settings and try again.';
  if(n==='NotFoundError'||n==='OverconstrainedError')return (video?'No camera or microphone was found on this device.':'No microphone was found on this device.');
  if(n==='NotReadableError')return 'Your camera or microphone is busy in another app. Please close it and try again.';
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return 'Calls need a secure connection (HTTPS) and a browser that supports camera and microphone.';
  return 'The call could not start. Please check your camera, microphone and internet connection, then try again.';
}
async function sendSignalTo(peerId,kind,payload){if(!peerId)return;await api('/api/calls/signal',{method:'POST',body:{receiverId:peerId,kind,payload:{...(payload||{}),callId:callOfferId}}})}
async function sendSignal(kind,payload){return sendSignalTo(callPeerId||(chatUser&&chatUser.id),kind,payload)}
function setCallStatus(t){if($('callStatus'))$('callStatus').textContent=t}
function updateCallButtons(){
  const inCall=callState!=='idle';
  if($('muteCallBtn')){$('muteCallBtn').classList.toggle('hidden',!inCall||!callStream);const a=callStream&&callStream.getAudioTracks()[0];$('muteCallBtn').textContent=a&&!a.enabled?'🔇 Unmute':'🎤 Mute'}
  if($('cameraCallBtn')){$('cameraCallBtn').classList.toggle('hidden',!inCall||!callIsVideo||!callStream);const v=callStream&&callStream.getVideoTracks()[0];$('cameraCallBtn').textContent=v&&!v.enabled?'📷 Camera On':'📷 Camera Off'}
}
function cleanupCall(status){
  stopRinging();clearTimeout(callTimeoutTimer);callTimeoutTimer=null;
  if($('incomingCall'))$('incomingCall').classList.add('hidden');
  if($('acceptCallBtn'))$('acceptCallBtn').classList.add('hidden');
  try{if(callPc)callPc.close()}catch{}
  try{if(callStream)callStream.getTracks().forEach(t=>t.stop())}catch{}
  if($('remoteVideo'))$('remoteVideo').srcObject=null;
  if($('localVideo'))$('localVideo').srcObject=null;
  callPc=null;callStream=null;pendingOffer=null;pendingIce=[];callState='idle';callPeerId=null;callOfferId=null;callIsVideo=false;
  if(status)setCallStatus(status);
  updateCallButtons();
}
function endCall(reason){
  const peer=callPeerId||(pendingOffer&&pendingOffer.senderId);
  const wasIdle=callState==='idle'&&!pendingOffer;
  if(peer&&!wasIdle)sendSignalTo(peer,'end',{reason:reason||'ended'}).catch(()=>{});
  cleanupCall(reason==='declined'?'Call declined':'Call ended');
  if($('callArea'))$('callArea').classList.add('hidden');
}
function armCallTimeout(kind){
  clearTimeout(callTimeoutTimer);
  callTimeoutTimer=setTimeout(()=>{
    if(kind==='outgoing'&&callState==='outgoing'){const peer=callPeerId;if(peer)sendSignalTo(peer,'end',{reason:'no-answer'}).catch(()=>{});cleanupCall('No answer. Please try again later.')}
    if(kind==='incoming'&&callState==='incoming'){const peer=callPeerId;if(peer)sendSignalTo(peer,'end',{reason:'no-answer'}).catch(()=>{});cleanupCall('Missed call');if($('callArea'))$('callArea').classList.add('hidden')}
  },45000);
}
function newPc(){
  callPc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'}]});
  callPc.ontrack=e=>{const v=$('remoteVideo');if(e.streams&&e.streams[0])v.srcObject=e.streams[0];else{if(!v.srcObject)v.srcObject=new MediaStream();v.srcObject.addTrack(e.track)}v.play&&v.play().catch(()=>{})};
  callPc.onicecandidate=e=>{if(e.candidate)sendSignal('ice',{candidate:e.candidate}).catch(()=>{})};
  const onState=()=>{if(!callPc)return;const st=callPc.connectionState||callPc.iceConnectionState;
    if(st==='connected'){clearTimeout(callTimeoutTimer);callState='connected';setCallStatus('Connected');updateCallButtons()}
    if(st==='failed'){const peer=callPeerId;if(peer)sendSignalTo(peer,'end',{reason:'network'}).catch(()=>{});cleanupCall('Call could not connect on this network. Please try again on Wi-Fi.')}
    if(st==='disconnected'&&callState==='connected')setCallStatus('Connection lost. Reconnecting...')};
  callPc.onconnectionstatechange=onState;callPc.oniceconnectionstatechange=onState;
  return callPc;
}
async function flushPendingIce(){const q=pendingIce;pendingIce=[];for(const c of q){try{await callPc.addIceCandidate(c)}catch{}}}
async function startCall(video){
  if(!chatUser){alert('Select a user first');return}
  if(callState!=='idle'){alert('You are already in a call. Please end that call first.');return}
  if(chatPrefGet(chatUser.id,'call','1')==='0'){alert('Calls are turned off for this chat. Turn on Allow calls in Chat Settings to call.');return}
  callState='outgoing';callPeerId=chatUser.id;callIsVideo=!!video;callOfferId='c'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);pendingIce=[];
  $('callArea').classList.remove('hidden');setCallStatus('Calling...');
  try{
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw Object.assign(new Error('unsupported'),{name:'NotSupportedError'});
    callStream=await navigator.mediaDevices.getUserMedia({audio:true,video:video?{facingMode:'user'}:false});
    $('localVideo').srcObject=callStream;updateCallButtons();
    const pc=newPc();callStream.getTracks().forEach(t=>pc.addTrack(t,callStream));
    const offer=await pc.createOffer();await pc.setLocalDescription(offer);
    await sendSignal('offer',{sdp:offer,video,senderName:me.name});
    setCallStatus('Ringing...');armCallTimeout('outgoing');
  }catch(err){
    const msg=(err&&err.status===403)?err.message:mediaErrorMessage(err,video);
    cleanupCall(msg);alert(msg);
  }
}
$('audioCallBtn').onclick=()=>startCall(false);
$('videoCallBtn').onclick=()=>startCall(true);
$('acceptCallBtn').onclick=async()=>{
  if(!pendingOffer)return;
  stopRinging();clearTimeout(callTimeoutTimer);
  const offer=pendingOffer;callState='connecting';callPeerId=offer.senderId;callIsVideo=!!offer.payload.video;
  try{
    $('acceptCallBtn').classList.add('hidden');setCallStatus('Connecting...');
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw Object.assign(new Error('unsupported'),{name:'NotSupportedError'});
    callStream=await navigator.mediaDevices.getUserMedia({audio:true,video:offer.payload.video?{facingMode:'user'}:false});
    $('localVideo').srcObject=callStream;updateCallButtons();
    const pc=newPc();callStream.getTracks().forEach(t=>pc.addTrack(t,callStream));
    await pc.setRemoteDescription(offer.payload.sdp);await flushPendingIce();
    const ans=await pc.createAnswer();await pc.setLocalDescription(ans);
    await sendSignal('answer',{sdp:ans});pendingOffer=null;
    setCallStatus('Connecting...');
  }catch(err){
    const msg=mediaErrorMessage(err,offer.payload.video);
    sendSignalTo(offer.senderId,'end',{reason:'media-error'}).catch(()=>{});
    cleanupCall(msg);alert(msg);
  }
};
if($('muteCallBtn'))$('muteCallBtn').onclick=()=>{const a=callStream&&callStream.getAudioTracks()[0];if(a){a.enabled=!a.enabled;updateCallButtons()}};
if($('cameraCallBtn'))$('cameraCallBtn').onclick=()=>{const v=callStream&&callStream.getVideoTracks()[0];if(v){v.enabled=!v.enabled;updateCallButtons()}};
$('endCallBtn').onclick=()=>endCall('ended');
setInterval(async()=>{
  if(!me||document.hidden)return;
  try{
    const d=await api('/api/calls/signals?since='+encodeURIComponent(callSince));
    for(const sig of (d.signals||[])){
      if(seenSignals.has(sig.id))continue;seenSignals.add(sig.id);
      if(sig.createdAt>callSince)callSince=sig.createdAt;
      const payload=sig.payload||{};
      if(sig.kind==='offer'){
        if(payload.callId&&payload.callId===callOfferId)continue; // duplicate offer: do not restart ringing
        if(callState==='incoming'&&callPeerId===sig.senderId)continue; // duplicate from same caller
        if(chatPrefGet(sig.senderId,'call','1')==='0'){ // Calls allow OFF for this chat: no ring, no incoming screen
          api('/api/calls/signal',{method:'POST',body:{receiverId:sig.senderId,kind:'end',payload:{callId:payload.callId||null,reason:'calls-off'}}}).catch(()=>{});continue;
        }
        if(callState!=='idle'){ // busy
          api('/api/calls/signal',{method:'POST',body:{receiverId:sig.senderId,kind:'end',payload:{callId:payload.callId||null,reason:'busy'}}}).catch(()=>{});continue;
        }
        pendingOffer=sig;callState='incoming';callPeerId=sig.senderId;callOfferId=payload.callId||null;callIsVideo=!!payload.video;pendingIce=[];
        chatUser={id:sig.senderId,name:payload.senderName||'Incoming call',pic:''};
        showOnlyPage('chat');showConversationState(chatUser.name);applyChatPrefs();
        $('incomingCall').classList.remove('hidden');
        $('incomingName').textContent=payload.senderName||'HARIZA SOCIAL';
        $('incomingAvatar').textContent=(payload.senderName||'H')[0].toUpperCase();
        $('incomingCallText').textContent=(payload.video?'Video':'Audio')+' incoming call';
        $('callArea').classList.remove('hidden');$('acceptCallBtn').classList.remove('hidden');
        setCallStatus('Ringing...');startRingingFor(sig.senderId);armCallTimeout('incoming');
      }
      else if(sig.kind==='answer'){
        if(callState!=='outgoing'||sig.senderId!==callPeerId||!callPc||callPc.remoteDescription)continue; // duplicate/stale answer ignored
        try{await callPc.setRemoteDescription(payload.sdp);await flushPendingIce();callState='connecting';setCallStatus('Connecting...')}catch{setCallStatus('Call could not connect. Please try again.')}
      }
      else if(sig.kind==='ice'){
        if(!payload.candidate||sig.senderId!==callPeerId)continue;
        if(callPc&&callPc.remoteDescription){try{await callPc.addIceCandidate(payload.candidate)}catch{}}
        else pendingIce.push(payload.candidate); // queue until remote description is set
      }
      else if(sig.kind==='end'){
        if(callState==='idle'||sig.senderId!==callPeerId)continue;
        const reason=payload.reason||'ended';
        const text=reason==='declined'?'Call declined':reason==='busy'?'The other person is busy on another call.':reason==='no-answer'?'No answer. Please try again later.':reason==='calls-off'?'Calls are turned off for this chat.':reason==='network'?'Call could not connect on this network. Please try again on Wi-Fi.':'Call ended';
        cleanupCall(text);
        if($('callArea'))$('callArea').classList.add('hidden');
      }
    }
  }catch{}
},3000);

function harizaBubbles(e){for(let i=0;i<14;i++){const b=document.createElement('span');b.className='hariza-bubble';const size=8+Math.random()*22;b.style.width=size+'px';b.style.height=size+'px';b.style.left=(e.clientX||innerWidth/2)+'px';b.style.top=(e.clientY||90)+'px';b.style.setProperty('--x',(Math.random()*160-80)+'px');document.body.appendChild(b);setTimeout(()=>b.remove(),1200)}}
document.addEventListener('click',e=>{if(e.target.closest('#messagesNavBtn,#chatUsers button,#audioCallBtn,#videoCallBtn'))harizaBubbles(e)});

// Top buttons fix v29
if($('messagesBtn'))$('messagesBtn').onclick=openChat;
if($('messagesNavBtn'))$('messagesNavBtn').onclick=async()=>{document.querySelectorAll('.nav-btn').forEach(b=>b.classList.toggle('active',b.id==='messagesNavBtn'));await openChat();};
$('notificationsBtn').onclick=()=>{showOnlyPage('notifications');loadNotifications(true)};
$('groupsBtn').onclick=()=>{showOnlyPage('explore');loadExplore();setTimeout(()=>{const g=$('exploreGroups');if(g)g.scrollIntoView({behavior:'smooth',block:'start'})},350)};
if($('settingsBtn'))$('settingsBtn').onclick=openSettings; if($('profileSettingsBtn'))$('profileSettingsBtn').onclick=openSettings;

document.querySelectorAll('[data-side-page]').forEach(btn=>{btn.onclick=()=>{showOnlyPage(btn.dataset.sidePage);if(btn.dataset.sidePage==='home'||btn.dataset.sidePage==='reels')loadFeed({cached:true});if(btn.dataset.sidePage==='explore')loadExplore();if(btn.dataset.sidePage==='profile'){refreshMe();loadProfilePosts()}}});
$('sideCreateGroupBtn').onclick=openCreateGroup;
$('sideStatusBtn').onclick=openStatusCreate;
$('sideSettingsBtn').onclick=openSettings;

$('sideGroupsBtn').onclick=()=>{showOnlyPage('explore');loadExplore()};
$('sideSongsBtn').onclick=()=>{showOnlyPage('explore');loadExplore()};

const harizaEmojis=['😀','😂','🥰','😍','😎','😭','😡','👍','👏','🙏','❤️','💙','💛','🔥','🎉','🌹','☕','🌧️','❄️','🏔️','🕌','🤲','✨','💯','😴','🤔','😜','🥳','😇','🤗'];
const picker=$('emojiPicker'); if(picker){picker.innerHTML=harizaEmojis.map(e=>`<button type="button" style="font-size:28px;background:none;border:none">${e}</button>`).join('');picker.querySelectorAll('button').forEach(b=>b.onclick=()=>{$('chatInput').value+=b.textContent;$('chatInput').focus()})}
if($('emojiBtn'))$('emojiBtn').onclick=()=>picker.classList.toggle('hidden');

const harizaStickers=['🥰','😂','😍','🤲','❤️','🔥','🎉','🌹','☕','❄️'];
if(picker){picker.innerHTML+='<div style="font-size:16px;margin:8px 0">Stickers</div>'+harizaStickers.map(e=>`<button type="button" class="stickerBtn" style="font-size:56px;background:none;border:none">${e}</button>`).join('');picker.querySelectorAll('.stickerBtn').forEach(b=>b.onclick=async()=>{if(!chatUser)return;try{await api('/api/messages/'+chatUser.id,{method:'POST',body:{text:b.textContent}});loadChatMessages()}catch(err){alert(err.message||'Message could not be sent.')}})}

if(picker){picker.innerHTML+='<div style="font-size:16px;margin:8px 0">Astro Stickers ✨</div>'+['✨','💛','🌙','⭐','🫶'].map(e=>`<button type="button" class="stickerBtn" style="font-size:56px;background:none;border:none">${e}</button>`).join('');picker.querySelectorAll('.stickerBtn').forEach(b=>b.onclick=async()=>{if(!chatUser)return;try{await api('/api/messages/'+chatUser.id,{method:'POST',body:{text:b.textContent}});loadChatMessages()}catch(err){alert(err.message||'Message could not be sent.')}})}

// ---------- Full-page Chat Settings, ringtones & message tones ----------
const HARIZA_RINGTONES={
  classic:{name:'Classic Ring',type:'square',notes:[[880,.7,.35],[880,.7,.9]]},
  softbell:{name:'Soft Bell',type:'sine',notes:[[659,.5,.15],[988,.8,.9]]},
  kashmir:{name:'Kashmir Chime',type:'sine',notes:[[523,.35,.08],[659,.35,.08],[784,.35,.08],[1046,.7,.9]]},
  gold:{name:'Gold Melody',type:'triangle',notes:[[784,.3,.07],[988,.3,.07],[1175,.3,.07],[988,.55,.9]]},
  silent:{name:'Silent',type:'sine',notes:[]}
};
const HARIZA_MESSAGE_TONES={
  ding:{name:'Ding',type:'sine',notes:[[1046,.25,.05]]},
  pop:{name:'Pop',type:'triangle',notes:[[523,.12,.04],[784,.18,.05]]},
  chime:{name:'Chime',type:'sine',notes:[[784,.25,.06],[1046,.4,.05]]},
  none:{name:'None',type:'sine',notes:[]}
};
let lastChatMsgId=null,tonePreviewStop=null,tonePreviewBtn=null,ringStopFn=null;
function chatPrefGet(userId,key,def){try{const v=localStorage.getItem('hariza-chat-'+key+'-'+userId);return v===null?def:v}catch{return def}}
function chatPrefSet(userId,key,val){try{localStorage.setItem('hariza-chat-'+key+'-'+userId,String(val))}catch{}}
function playTonePattern(tone,repeat){
  // Original in-browser tones (WebAudio oscillators); no audio files.
  if(!tone||!tone.notes.length)return{stop(){},duration:0};
  let ctx;try{ctx=ringCtx||new (window.AudioContext||window.webkitAudioContext)();ringCtx=ctx;if(ctx.state==='suspended')ctx.resume()}catch{return{stop(){},duration:0}}
  const timers=[];let stopped=false;
  const cycle=tone.notes.reduce((a,n)=>a+n[1]+n[2],0);
  const playCycle=()=>{
    if(stopped)return;let t=ctx.currentTime+0.02;
    for(const [freq,dur,gap] of tone.notes){
      const o=ctx.createOscillator(),g=ctx.createGain();
      o.type=tone.type;o.frequency.value=freq;
      g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.12,t+0.03);
      g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
      o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+dur+0.05);
      t+=dur+gap;
    }
    if(repeat)timers.push(setTimeout(playCycle,cycle*1000));
  };
  playCycle();
  return{stop(){stopped=true;timers.forEach(clearTimeout)},duration:cycle};
}
function stopTonePreview(){if(tonePreviewStop){tonePreviewStop();tonePreviewStop=null}if(tonePreviewBtn){tonePreviewBtn.textContent='▶ Preview';tonePreviewBtn=null}}
function previewTone(tone,btn){
  const wasBtn=tonePreviewBtn===btn;stopTonePreview();
  if(wasBtn||!tone.notes.length)return;
  const player=playTonePattern(tone,true);tonePreviewStop=player.stop;tonePreviewBtn=btn;btn.textContent='⏹ Stop';
  setTimeout(()=>{if(tonePreviewBtn===btn)stopTonePreview()},Math.min(6000,Math.max(2500,player.duration*2000)));
}
function startRingingFor(userId){
  stopRinging();
  const notifyOn=chatPrefGet(userId,'notify','1')!=='0';
  if(notifyOn){try{if(Notification&&Notification.permission==='default')Notification.requestPermission();if(Notification&&Notification.permission==='granted')new Notification('HARIZA SOCIAL incoming call')}catch{}}
  if(chatPrefGet(userId,'vibrate','1')!=='0'){try{navigator.vibrate&&navigator.vibrate([500,300,500,300,500,300,500])}catch{}}
  const tone=HARIZA_RINGTONES[chatPrefGet(userId,'ringtone','classic')]||HARIZA_RINGTONES.classic;
  const player=playTonePattern(tone,true);ringStopFn=player.stop; // Silent tone: vibration/notification only
}
function startRinging(){startRingingFor(chatUser?chatUser.id:'')}
function stopRinging(){if(ringStopFn){ringStopFn();ringStopFn=null}if(ringTimer){clearInterval(ringTimer);ringTimer=null}try{navigator.vibrate&&navigator.vibrate(0)}catch{}}
function maybePlayMessageTone(messages){
  if(!chatUser||!messages.length)return;
  const last=messages[messages.length-1];
  const isNew=lastChatMsgId!==null&&last.id!==lastChatMsgId;
  lastChatMsgId=last.id;
  if(!isNew||last.senderId===me.id)return;
  if(chatPrefGet(chatUser.id,'notify','1')==='0')return;
  const tone=HARIZA_MESSAGE_TONES[chatPrefGet(chatUser.id,'msgtone','ding')]||HARIZA_MESSAGE_TONES.ding;
  playTonePattern(tone,false);
}
function renderToneList(elId,tones,prefKey,def){
  const el=$(elId);if(!el||!chatUser)return;
  const selected=chatPrefGet(chatUser.id,prefKey,def);
  el.innerHTML=Object.entries(tones).map(([id,t])=>
    `<div class="tone-row${id===selected?' selected':''}"><span class="tone-check">${id===selected?'✓':''}</span><button type="button" class="tone-name" data-tone-select="${prefKey}:${id}">${escapeHtml(t.name)}</button><button type="button" class="secondary" data-tone-preview="${prefKey}:${id}">▶ Preview</button></div>`).join('');
  el.querySelectorAll('[data-tone-select]').forEach(b=>b.onclick=()=>{
    const id=b.dataset.toneSelect.split(':')[1];
    chatPrefSet(chatUser.id,prefKey,id);renderToneList(elId,tones,prefKey,def);
    if($('chatSettingsSaved'))$('chatSettingsSaved').textContent='Saved: '+tones[id].name+' for this chat.';
  });
  el.querySelectorAll('[data-tone-preview]').forEach(b=>b.onclick=()=>{
    const id=b.dataset.tonePreview.split(':')[1];previewTone(tones[id],b);
  });
}
function applyChatPrefs(){
  if(!chatUser)return;
  const theme=chatPrefGet(chatUser.id,'theme','');
  if($('chatBox'))$('chatBox').style.background=theme||'';
  if($('chatThemeSelect'))$('chatThemeSelect').value=theme;
  if($('chatNotifyToggle'))$('chatNotifyToggle').checked=chatPrefGet(chatUser.id,'notify','1')!=='0';
  if($('chatVibrateToggle'))$('chatVibrateToggle').checked=chatPrefGet(chatUser.id,'vibrate','1')!=='0';
  const callsOn=chatPrefGet(chatUser.id,'call','1')!=='0';
  if($('chatCallToggle'))$('chatCallToggle').checked=callsOn;
  if($('audioCallBtn'))$('audioCallBtn').disabled=!callsOn;
  if($('videoCallBtn'))$('videoCallBtn').disabled=!callsOn;
}
function openChatSettings(){
  if(!chatUser)return;
  stopTonePreview();applyChatPrefs();
  if($('chatSettingsName'))$('chatSettingsName').textContent=chatUser.name||'Chat';
  if($('chatSettingsDp'))$('chatSettingsDp').innerHTML=$('chatWithDp')?$('chatWithDp').innerHTML:escapeHtml(((chatUser.name||'H')[0]||'H').toUpperCase());
  renderToneList('ringtoneList',HARIZA_RINGTONES,'ringtone','classic');
  renderToneList('messageToneList',HARIZA_MESSAGE_TONES,'msgtone','ding');
  const p=$('page-chat');if(p)p.classList.add('chat-settings-open');
  if($('chatSettingsPage'))$('chatSettingsPage').classList.remove('hidden');
  const body=document.querySelector('.chat-settings-body');if(body)body.scrollTop=0;
}
function closeChatSettings(){
  stopTonePreview();
  const p=$('page-chat');if(p)p.classList.remove('chat-settings-open');
  if($('chatSettingsPage'))$('chatSettingsPage').classList.add('hidden');
  if(chatUser)showConversationState(chatUser.name,chatUser.pic||'');
}
if($('chatSettingsBtn'))$('chatSettingsBtn').onclick=openChatSettings;
if($('chatSettingsBackBtn'))$('chatSettingsBackBtn').onclick=closeChatSettings;
if($('chatThemeSelect'))$('chatThemeSelect').onchange=e=>{if(chatUser){chatPrefSet(chatUser.id,'theme',e.target.value);applyChatPrefs()}};
if($('chatNotifyToggle'))$('chatNotifyToggle').onchange=e=>{if(chatUser)chatPrefSet(chatUser.id,'notify',e.target.checked?'1':'0')};
if($('chatVibrateToggle'))$('chatVibrateToggle').onchange=e=>{if(chatUser)chatPrefSet(chatUser.id,'vibrate',e.target.checked?'1':'0')};
if($('chatCallToggle'))$('chatCallToggle').onchange=e=>{if(chatUser){chatPrefSet(chatUser.id,'call',e.target.checked?'1':'0');applyChatPrefs()}};

let harizaSongs=[]; api('/api/songs').then(d=>{harizaSongs=d.songs||[]}).catch(()=>{});
if($('statusSongSelect'))$('statusSongSelect').onchange=async e=>{if(!harizaSongs.length){try{harizaSongs=(await api('/api/songs')).songs||[]}catch{}}const song=harizaSongs.find(x=>x.postId===e.target.value);const a=$('statusSongPreview');if(song&&a){a.src=song.audioUrl;a.play().catch(()=>{})}else if(a){a.pause();a.removeAttribute('src')}};
if($('chatProfileBtn'))$('chatProfileBtn').onclick=()=>{if(chatUser)openUserProfile(chatUser.id)};
if($('chatShareProfileBtn'))$('chatShareProfileBtn').onclick=async()=>{const url=location.origin+'/?user='+(chatUser?chatUser.id:'');try{await navigator.clipboard.writeText(url);alert('Profile link copied: '+url)}catch{prompt('Copy profile link:',url)}};

// ---------- Phase B3: complete creator profile + back-to-Reel restore ----------
let profileReturnState = null;
let currentProfileTab = 'all';
let ownProfileTab = 'all';
let ownProfilePosts = [];

// v93 update (Muhammad): profile par sab posts aur videos/Reels nazar
// aayein jaise Facebook par. Default "All" timeline mein har post, video
// post aur Reel ek saath aati hai; Posts tab sirf normal posts, Videos
// tab saari videos (Reels + video posts) grid mein. Private account ka
// rule backend se waisa hi hai (locked profile par posts aati hi nahi).
function profileVideoPosts(posts) {
  return posts.filter(p => p.kind === 'reel' || p.mediaType === 'video');
}
function filterProfilePosts(posts, tab) {
  if (tab === 'posts') return posts.filter(p => p.kind !== 'reel');
  if (tab === 'videos' || tab === 'reels') return profileVideoPosts(posts);
  return posts;
}
function renderProfileTabsInto(tabsId, posts, activeTab, onPick) {
  const box = $(tabsId);
  if (!box) return;
  const normalCount = posts.filter(p => p.kind !== 'reel').length;
  const videoCount = profileVideoPosts(posts).length;
  box.innerHTML =
    `<button type="button" data-profile-tab="all" class="${activeTab === 'all' ? 'active' : ''}">${escapeHtml(t('allWord'))} (${posts.length})</button>
     <button type="button" data-profile-tab="posts" class="${activeTab === 'posts' ? 'active' : ''}">${escapeHtml(t('posts'))} (${normalCount})</button>
     <button type="button" data-profile-tab="videos" class="${activeTab === 'videos' ? 'active' : ''}">${escapeHtml(t('videosWord'))} (${videoCount})</button>`;
  box.querySelectorAll('[data-profile-tab]').forEach(btn => {
    btn.onclick = () => onPick(btn.dataset.profileTab);
  });
}
function renderProfileFeed(posts, tab, containerId) {
  const box = $(containerId);
  if (!box) return;
  const list = filterProfilePosts(posts, tab);
  if (tab === 'videos' || tab === 'reels') {
    box.innerHTML = list.length
      ? '<div class="profile-reels-grid">' + list.map(p =>
          `<button type="button" class="profile-reel-tile" data-profile-video="${escapeHtml(p.id)}" data-profile-video-kind="${escapeHtml(p.kind || 'post')}" aria-label="Open this video">
             <video src="${escapeHtml(p.mediaUrl)}" muted playsinline preload="metadata"></video>
             <span>${p.kind === 'reel' ? '🎬' : '▶️'} ${escapeHtml(p.caption || p.title || 'Video')}</span>
             <span class="profile-tile-views" data-views-for="${escapeHtml(p.id)}">${viewsLabel(p)}</span>
           </button>`).join('') + '</div>'
      : '<p class="empty">' + escapeHtml(t('noVideosYet')) + '</p>';
    box.querySelectorAll('[data-profile-video]').forEach(btn => {
      btn.onclick = async () => {
        if (btn.dataset.profileVideoKind === 'reel') {
          profileReturnState = null;
          document.querySelectorAll('.nav-btn').forEach(b =>
            b.classList.toggle('active', b.dataset.page === 'reels'));
          showOnlyPage('reels');
          await loadFeed();
          const feed = $('reelsFeed');
          const slide = feed.querySelector('[data-post-id="' + btn.dataset.profileVideo + '"]');
          if (slide && feed.clientHeight) {
            const index = [...feed.querySelectorAll('[data-reel-slide]')].indexOf(slide);
            feed.scrollTop = Math.max(0, index) * feed.clientHeight;
          }
        } else {
          // Normal video post: All timeline mein usi post par le jao.
          if (containerId === 'userProfilePosts') {
            currentProfileTab = 'all';
            renderProfileTabsInto('userProfileTabs', posts, 'all', pickUserProfileTab(posts));
            renderProfileFeed(posts, 'all', 'userProfilePosts');
          } else {
            ownProfileTab = 'all';
            renderProfileTabsInto('ownProfileTabs', ownProfilePosts, 'all', pickOwnProfileTab);
            renderProfileFeed(ownProfilePosts, 'all', 'profilePosts');
          }
          const el = document.querySelector('[data-post="' + btn.dataset.profileVideo + '"]');
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      };
    });
  } else {
    box.innerHTML = list.length
      ? list.map(postHtml).join('')
      : '<p class="empty">' + escapeHtml(t('noPostsYet')) + '</p>';
    bindPostActions();
  }
}
function pickUserProfileTab(posts) {
  return tab => {
    currentProfileTab = tab;
    renderProfileTabsInto('userProfileTabs', posts, tab, pickUserProfileTab(posts));
    renderProfileFeed(posts, tab, 'userProfilePosts');
  };
}
function pickOwnProfileTab(tab) {
  ownProfileTab = tab;
  renderProfileTabsInto('ownProfileTabs', ownProfilePosts, tab, pickOwnProfileTab);
  renderProfileFeed(ownProfilePosts, tab, 'profilePosts');
}
function renderProfileTab(posts) {
  renderProfileFeed(posts, currentProfileTab, 'userProfilePosts');
}

// Owner direct blue tick grant/revoke: button only for official/founder
// admin (me.isAdmin from server), inline two-tap confirm, no browser prompt.
function blueTickGrantBtnHtml(u) {
  if (!me || !me.isAdmin || u.id === me.id) return '';
  return `<button type="button" class="follow-btn bluetick-grant-btn" data-bluetick-grant="${escapeHtml(u.id)}" data-verified="${u.verified ? '1' : ''}">${u.verified ? '☑️ Remove Blue Tick' : '☑️ Give Blue Tick'}</button>`;
}
function bindBlueTickGrant(u) {
  const btn = document.querySelector('[data-bluetick-grant]');
  if (!btn) return;
  let armed = false, timer = null;
  btn.onclick = async () => {
    const verified = btn.dataset.verified === '1';
    if (!armed) {
      armed = true;
      btn.textContent = verified ? 'Confirm Remove Blue Tick?' : 'Confirm Give Blue Tick?';
      btn.classList.add('confirming');
      timer = setTimeout(() => { armed = false; btn.classList.remove('confirming'); btn.textContent = verified ? '☑️ Remove Blue Tick' : '☑️ Give Blue Tick'; }, 4000);
      return;
    }
    clearTimeout(timer); armed = false; btn.classList.remove('confirming');
    btn.disabled = true; btn.textContent = 'Please wait...';
    try {
      const result = await api('/api/verification/' + (verified ? 'revoke' : 'grant') + '/' + btn.dataset.bluetickGrant, { method: 'POST', body: {} });
      const nowVerified = !!(result.user && result.user.verified);
      btn.dataset.verified = nowVerified ? '1' : '';
      btn.textContent = nowVerified ? '☑️ Remove Blue Tick' : '☑️ Give Blue Tick';
      const head = document.querySelector('#userProfileHead h2');
      if (head) head.innerHTML = escapeHtml(u.name) + verifiedBadge({ verified: nowVerified });
    } catch (err) {
      btn.textContent = verified ? '☑️ Remove Blue Tick' : '☑️ Give Blue Tick';
      alert(err.message);
    } finally { btn.disabled = false; }
  };
}

async function openUserProfile(userId) {
  if (!userId) return;
  const visiblePage = document.querySelector('.page:not(.hidden)');
  const pageName = visiblePage ? visiblePage.id.replace('page-', '') : 'home';
  if (pageName !== 'userprofile') {
    const box = $('reelsFeed');
    const openPanel = document.querySelector('.reel-comments:not(.hidden)');
    const openList = openPanel ? openPanel.querySelector('.reel-comments-list') : null;
    const openHomeComments = document.querySelector('.comments:not(.hidden)');
    profileReturnState = {
      page: pageName,
      scrollTop: box ? box.scrollTop : 0,
      windowScrollY: window.scrollY || 0,
      commentsPanelId: openPanel ? openPanel.id : '',
      commentsScrollTop: openList ? openList.scrollTop : 0,
      homeCommentsId: openHomeComments ? openHomeComments.id : '',
    };
    if (pageName === 'reels') pauseAllReels();
  }
  document.querySelectorAll('.page').forEach(x => x.classList.add('hidden'));
  $('page-userprofile').classList.remove('hidden');
  document.body.classList.add('profile-focus');
  window.scrollTo(0, 0);
  $('userProfilePosts').innerHTML = '<p class="empty">Loading profile...</p>';
  $('userProfileTabs').innerHTML = '';
  try {
    const data = await api('/api/users/' + userId + '/profile');
    const u = data.user;
    const own = me && u.id === me.id;
    $('userProfileHead').innerHTML = `<div class="card profile-card">
      ${u.coverUrl ? `<img class="profile-cover" src="${escapeHtml(u.coverUrl)}" alt="" onerror="this.style.display='none'">` : ''}
      ${avatarHtml(u)}
      <h2>${escapeHtml(u.name)}${verifiedBadge(u)}</h2>
      <p class="muted">@${escapeHtml(u.username)}</p>
      ${u.inviteBadge ? `<p class="profile-invite-badge">${inviteBadgeHtml(u)}</p>` : ''}
      ${u.bio ? `<p>${escapeHtml(u.bio)}</p>` : ''}
      <div class="stats">
        <div><strong>${u.posts}</strong><span>Posts</span></div>
        <div><strong id="profileFollowersCount">${u.followers}</strong><span>Followers</span></div>
        <div><strong>${u.following}</strong><span>Following</span></div>
        <div><strong>${typeof formatCompactCount==='function'?formatCompactCount(u.profileViews||0):(u.profileViews||0)}</strong><span>${escapeHtml(t('profileViews'))}</span></div>
      </div>
      ${own ? '' : `<div class="profile-actions">
        <button type="button" class="follow-btn ${followBtnClass(u)}" data-profile-follow="${escapeHtml(u.id)}">${followBtnLabel(u)}</button>
        <button type="button" class="follow-btn profile-message-btn" data-profile-message="${escapeHtml(u.id)}" data-profile-name="${escapeHtml(u.name)}">💬 ${escapeHtml(t('messageWord'))}</button>
        ${blueTickGrantBtnHtml(u)}
      </div>`}
    </div>` + (own
      ? '<div class="card"><h3>' + escapeHtml(t('whoViewed')) + ' · ' + (u.profileViews || 0) + '</h3>' +
        profileViewersHtml(u.profileViewers || [], u.profileViews || 0) + '</div>' : '');
    if (u.locked) {
      $('userProfileTabs').innerHTML = '';
      $('userProfilePosts').innerHTML = '<div class="card profile-locked"><div class="profile-lock-icon" aria-hidden="true">🔒</div><h3>This account is private</h3><p class="muted">Follow to see their posts and reels.</p></div>';
      const lf = document.querySelector('[data-profile-follow]');
      if (lf) lf.onclick = async () => { await api('/api/users/' + lf.dataset.profileFollow + '/follow', { method: 'POST', body: {} }); openUserProfile(u.id); };
      const lm = document.querySelector('[data-profile-message]');
      if (lm) lm.onclick = async () => { profileReturnState = null; await openChat(); startChat(lm.dataset.profileMessage, lm.dataset.profileName); };
      bindBlueTickGrant(u);
      return;
    }
    currentProfileTab = 'all';
    renderProfileTabsInto('userProfileTabs', data.posts, 'all', pickUserProfileTab(data.posts));
    renderProfileFeed(data.posts, 'all', 'userProfilePosts');
    const followBtn = document.querySelector('[data-profile-follow]');
    if (followBtn) followBtn.onclick = async () => {
      try {
        const result = await api('/api/users/' + followBtn.dataset.profileFollow + '/follow',
          { method: 'POST', body: {} });
        followBtn.textContent = followBtnLabel(result.user);
        followBtn.classList.toggle('following', !!(result.user && (result.user.followedByMe || result.user.followRequested)));
        const countEl = $('profileFollowersCount');
        if (countEl && result.user) countEl.textContent = result.user.followers;
      } catch (err) { alert(err.message); }
    };
    bindBlueTickGrant(u);
    const msgBtn = document.querySelector('[data-profile-message]');
    if (msgBtn) msgBtn.onclick = async () => {
      profileReturnState = null;
      await openChat();
      startChat(msgBtn.dataset.profileMessage, msgBtn.dataset.profileName);
    };
  } catch (err) {
    $('userProfilePosts').innerHTML = '<p class="empty">' + escapeHtml(err.message) + '</p>';
  }
}
document.addEventListener('click', e => { const b = e.target.closest('[data-user-profile]'); if (b) openUserProfile(b.dataset.userProfile); });
$('userProfileBack').onclick = async () => {
  const state = profileReturnState;
  profileReturnState = null;
  if (state && state.page && state.page !== 'userprofile' && $('page-' + state.page)) {
    document.querySelectorAll('.nav-btn').forEach(b =>
      b.classList.toggle('active', b.dataset.page === state.page));
    showOnlyPage(state.page);
    if (state.page === 'reels') {
      const box = $('reelsFeed');
      if (box) {
        box.scrollTop = state.scrollTop || 0;
        const slides = box.querySelectorAll('[data-reel-slide]');
        const active = slides[box.clientHeight ? Math.round(box.scrollTop / box.clientHeight) : 0];
        const video = active && active.querySelector('.reel-video');
        if (video) { video.muted = !reelSoundOn; video.play().catch(() => {}); }
      }
      if (state.commentsPanelId && $(state.commentsPanelId)) {
        $(state.commentsPanelId).classList.remove('hidden');
        const list = $(state.commentsPanelId).querySelector('.reel-comments-list');
        if (list) list.scrollTop = state.commentsScrollTop || 0;
      }
    } else {
      if (state.homeCommentsId && $(state.homeCommentsId)) $(state.homeCommentsId).classList.remove('hidden');
      window.scrollTo(0, state.windowScrollY || 0);
    }
    return;
  }
  if (state && state.page === 'reels') {
    document.querySelectorAll('.nav-btn').forEach(b =>
      b.classList.toggle('active', b.dataset.page === 'reels'));
    showOnlyPage('reels');
    await loadFeed();
    const box = $('reelsFeed');
    if (box && box.clientHeight) {
      let top = state.scrollTop;
      if (state.postId) {
        const slides = [...box.querySelectorAll('[data-reel-slide]')];
        const index = slides.findIndex(s => s.dataset.postId === state.postId);
        if (index >= 0) top = index * box.clientHeight;
      }
      box.scrollTop = top;
      const slides = box.querySelectorAll('[data-reel-slide]');
      const active = slides[Math.round(box.scrollTop / box.clientHeight)];
      const video = active && active.querySelector('.reel-video');
      if (video) { video.muted = !reelSoundOn; video.play().catch(() => {}); }
    }
    return;
  }
  document.querySelector('[data-page="home"]').click();
};

// Ringing engine lives with Chat Settings tones (startRingingFor/stopRinging).

$('incomingAccept').onclick=()=>{$('incomingCall').classList.add('hidden');$('acceptCallBtn').click()};
$('incomingDecline').onclick=()=>{$('incomingCall').classList.add('hidden');endCall('declined')};


document.addEventListener('click',async e=>{const f=e.target.closest('[data-fav-post]');if(f){let fav=JSON.parse(localStorage.getItem('harizaFavs')||'[]');fav=fav.includes(f.dataset.favPost)?fav.filter(x=>x!==f.dataset.favPost):[...fav,f.dataset.favPost];localStorage.setItem('harizaFavs',JSON.stringify(fav));f.textContent=fav.includes(f.dataset.favPost)?'⭐ Favourited':'⭐ Favourite';}const inv=e.target.closest('[data-invite-group]');if(inv){const url=location.origin+'/?group='+inv.dataset.inviteGroup;try{await navigator.clipboard.writeText(url);alert('Group invite link copied: '+url)}catch{prompt('Copy group invite link:',url)}}});

document.addEventListener('click',e=>{const b=e.target.closest('[data-comments-toggle]');if(b)document.getElementById('comments-'+b.dataset.commentsToggle)?.classList.toggle('hidden')});

if($('emojiBtn'))$('emojiBtn').onclick=()=>$('emojiPicker').classList.toggle('hidden');

let voiceRec,voiceChunks=[];if($('voiceBtn'))$('voiceBtn').onclick=async()=>{if(voiceRec&&voiceRec.state==='recording'){voiceRec.stop();return}const stream=await navigator.mediaDevices.getUserMedia({audio:true});voiceRec=new MediaRecorder(stream);voiceChunks=[];voiceRec.ondataavailable=e=>voiceChunks.push(e.data);voiceRec.onstop=async()=>{stream.getTracks().forEach(t=>t.stop());alert('Voice message recorded')};voiceRec.start();alert('Recording... tap mic again to stop')};

function timeAgo(d){const sec=(Date.now()-new Date(d))/1000;if(sec<60)return'Just now';const m=Math.floor(sec/60);if(m<60)return m+' minutes ago';const h=Math.floor(m/60);if(h<24)return h+' hours ago';const days=Math.floor(h/24);if(days<30)return days+' days ago';const mo=Math.floor(days/30);if(mo<12)return mo+' months ago';return Math.floor(mo/12)+' years ago'}
