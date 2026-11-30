// Trend Video Tracker Application
class TrendVideoApp {
    constructor() {
        this.apiKey = localStorage.getItem('virloApiKey') || '';
        this.scheduledTimes = JSON.parse(localStorage.getItem('scheduledTimes') || '[]');
        this.checkInterval = null;
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.renderScheduledTimes();
        this.startScheduleChecker();
        
        // Load cached results if available
        this.loadCachedResults();
    }

    setupEventListeners() {
        // Add time to schedule
        document.getElementById('addTimeBtn').addEventListener('click', () => this.addScheduledTime());
        
        // Save API key
        document.getElementById('saveApiKeyBtn').addEventListener('click', () => this.saveApiKey());
        
        // Fetch buttons
        document.getElementById('fetchTikTokBtn').addEventListener('click', () => this.fetchTrendingVideos('tiktok'));
        document.getElementById('fetchYouTubeBtn').addEventListener('click', () => this.fetchTrendingVideos('youtube'));
        document.getElementById('fetchBothBtn').addEventListener('click', () => this.fetchTrendingVideos('both'));
        
        // Enter key handlers
        document.getElementById('timeInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.addScheduledTime();
        });
        
        document.getElementById('apiKeyInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.saveApiKey();
        });
    }

    addScheduledTime() {
        const timeInput = document.getElementById('timeInput');
        const time = timeInput.value;
        
        if (!time) {
            this.showStatus('Please select a time', 'error');
            return;
        }
        
        if (this.scheduledTimes.includes(time)) {
            this.showStatus('This time is already scheduled', 'error');
            return;
        }
        
        this.scheduledTimes.push(time);
        this.scheduledTimes.sort();
        localStorage.setItem('scheduledTimes', JSON.stringify(this.scheduledTimes));
        
        this.renderScheduledTimes();
        timeInput.value = '';
        this.showStatus(`Time ${time} added to schedule`, 'success');
    }

    removeScheduledTime(time) {
        this.scheduledTimes = this.scheduledTimes.filter(t => t !== time);
        localStorage.setItem('scheduledTimes', JSON.stringify(this.scheduledTimes));
        this.renderScheduledTimes();
        this.showStatus(`Time ${time} removed from schedule`, 'success');
    }

    renderScheduledTimes() {
        const list = document.getElementById('scheduledTimesList');
        
        if (this.scheduledTimes.length === 0) {
            list.innerHTML = '<li style="color: #999; background: transparent;">No scheduled times yet</li>';
            return;
        }
        
        list.innerHTML = this.scheduledTimes.map(time => `
            <li>
                ${time}
                <button onclick="app.removeScheduledTime('${time}')" title="Remove">×</button>
            </li>
        `).join('');
    }

    saveApiKey() {
        const apiKeyInput = document.getElementById('apiKeyInput');
        const apiKey = apiKeyInput.value.trim();
        
        if (!apiKey) {
            this.showStatus('Please enter an API key', 'error');
            return;
        }
        
        this.apiKey = apiKey;
        localStorage.setItem('virloApiKey', apiKey);
        apiKeyInput.value = '';
        this.showStatus('API key saved successfully', 'success');
    }

    startScheduleChecker() {
        // Check every minute if it's time to fetch
        this.checkInterval = setInterval(() => {
            const now = new Date();
            const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
            
            const currentDay = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
            const scheduledMinute = `${currentDay}T${currentTime}`;

            if (this.scheduledTimes.includes(currentTime)) {
                // Check if we already fetched in this minute
                const lastFetch = localStorage.getItem('lastScheduledFetch');
                if (lastFetch !== scheduledMinute) {
                    localStorage.setItem('lastScheduledFetch', scheduledMinute);
                    this.showStatus(`Scheduled fetch triggered at ${currentTime}`, 'info');
                    this.fetchTrendingVideos('both');
                }
            }
        }, 60000); // Check every minute
    }

    async fetchTrendingVideos(platform) {
        if (!this.apiKey) {
            this.showStatus('Please configure your API key first', 'error');
            return;
        }

        const buttons = ['fetchTikTokBtn', 'fetchYouTubeBtn', 'fetchBothBtn'];
        buttons.forEach(id => {
            document.getElementById(id).disabled = true;
        });

        this.showStatus('Fetching trending videos... This may take a moment', 'loading');

        try {
            const demoPlatforms = [];
            if (platform === 'both' || platform === 'tiktok') {
                if (!await this.fetchPlatformVideos('tiktok')) demoPlatforms.push('tiktok');
            }
            
            if (platform === 'both' || platform === 'youtube') {
                if (!await this.fetchPlatformVideos('youtube')) demoPlatforms.push('youtube');
            }
            
            if (demoPlatforms.length) {
                this.showStatus(`API unavailable for ${demoPlatforms.join(', ')}. Showing demo data for those platforms.`, 'info');
            } else {
                this.showStatus('Videos fetched successfully!', 'success');
            }
        } catch (error) {
            console.error('Error fetching videos:', error);
            this.showStatus(`Error: ${error.message}`, 'error');
        } finally {
            buttons.forEach(id => {
                document.getElementById(id).disabled = false;
            });
        }
    }

    async fetchPlatformVideos(platform) {
        // Use Virlo API's /videos/digest endpoint for trending content
        try {
            // Build URL with query parameters
            const params = new URLSearchParams({
                limit: '25'
            });

            // Add platform-specific niche if available
            if (platform === 'tiktok') {
                // TikTok-focused niches
            } else if (platform === 'youtube') {
                // YouTube-focused content
            }

            const response = await fetch(`https://api.virlo.ai/videos/digest?${params}`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${this.apiKey}`
                }
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.message || `API request failed: ${response.status}`);
            }

            const responseData = await response.json();

            // Validate API response structure
            if (!responseData || !Array.isArray(responseData.data)) {
                throw new Error('Invalid API response structure');
            }

            // Filter videos by platform type
            let videos = responseData.data;
            if (platform === 'tiktok') {
                videos = videos.filter(v => v.type === 'tiktok');
            } else if (platform === 'youtube') {
                videos = videos.filter(v => v.type === 'youtube');
            }

            // If not enough platform-specific videos, use all
            if (videos.length < 10) {
                videos = responseData.data;
            }

            // Transform to consistent format and get top 25
            const transformedVideos = videos.slice(0, 25).map(video => ({
                id: video.id,
                title: video.description ? video.description.substring(0, 100) : 'Trending Video',
                creator: video.author_id ? `@creator_${video.author_id.substring(0, 8)}` : '@unknown',
                views: video.views || 0,
                likes: video.number_of_likes || 0,
                comments: video.number_of_comments || 0,
                thumbnail: video.thumbnail_url || 'https://via.placeholder.com/300x400/667eea/ffffff?text=Video',
                url: video.url || '#',
                uploadDate: video.publish_date || new Date().toISOString(),
                platform: video.type || platform,
                niche: video.niche || 'unknown'
            }));

            // Cache and display results
            this.cacheResults(platform, transformedVideos);
            this.displayVideos(platform, transformedVideos);
            return true;

        } catch (error) {
            // If real API fails, use mock data for demonstration
            console.warn(`API call failed for ${platform}, using mock data:`, error);
            this.showStatus(`⚠️ API unavailable, showing demo data for ${platform}`, 'info');
            const mockVideos = this.generateMockVideos(platform, 25);
            this.displayVideos(platform, mockVideos, { demo: true });
            return false;
        }
    }

    generateMockVideos(platform, count) {
        const mockVideos = [];
        const titles = [
            'Amazing dance tutorial that went viral!',
            'Top 10 life hacks you need to know',
            'Unbelievable cooking transformation',
            'This trend is taking over the internet',
            'Epic fail compilation 2026',
            'Mind-blowing magic trick revealed',
            'Pet doing something absolutely adorable',
            'DIY project that looks professional',
            'Fitness routine for beginners',
            'Gaming highlights - insane moments',
            'Fashion haul from latest collection',
            'Travel vlog - hidden gems',
            'Comedy sketch that\'s hilarious',
            'Music cover that sounds incredible',
            'Art process that\'s so satisfying',
            'Food review - this place is amazing',
            'Tech unboxing and first impressions',
            'Motivational story that will inspire you',
            'Beauty tips and tricks',
            'Sports highlights - best plays',
            'Educational content made fun',
            'Reaction video to trending topic',
            'Challenge accepted - can I do it?',
            'Behind the scenes content',
            'Transformation before and after'
        ];

        const creators = [
            '@trendyuser', '@viralcreator', '@contentking', '@creativequeen',
            '@funnyvideos', '@dancepro', '@techgeek', '@foodlover',
            '@travelbug', '@fitnessguru', '@artisticmind', '@musiclover'
        ];

        for (let i = 0; i < count; i++) {
            mockVideos.push({
                id: `${platform}_${i}`,
                title: titles[i] || `Trending ${platform} video #${i + 1}`,
                creator: creators[i % creators.length],
                views: Math.floor(Math.random() * 5000000) + 100000,
                likes: Math.floor(Math.random() * 500000) + 10000,
                comments: Math.floor(Math.random() * 50000) + 1000,
                thumbnail: `https://via.placeholder.com/300x400/667eea/ffffff?text=${platform.toUpperCase()}+%23${i+1}`,
                url: `https://${platform === 'tiktok' ? 'tiktok.com' : 'youtube.com'}/video/${i}`,
                uploadDate: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString()
            });
        }

        return mockVideos;
    }

    displayVideos(platform, videos, { demo = false } = {}) {
        const resultsDiv = document.getElementById(`${platform}Results`);
        const gridDiv = document.getElementById(`${platform}Grid`);
        const lastUpdatedDiv = document.getElementById(`${platform}LastUpdated`);
        
        resultsDiv.style.display = 'block';
        lastUpdatedDiv.textContent = demo
            ? `Demo data (API unavailable). Generated: ${new Date().toLocaleString()}`
            : `Last updated: ${new Date().toLocaleString()}`;
        
        gridDiv.innerHTML = videos.map((video, index) => `
            <div class="video-card" data-url="${this.escapeAttr(this.safeHttpUrl(video.url))}">
                <div class="video-rank">#${index + 1}</div>
                <img src="${this.escapeAttr(this.safeHttpUrl(video.thumbnail) || 'https://via.placeholder.com/300x400/667eea/ffffff?text=Video')}" alt="${this.escapeAttr(video.title)}" class="video-thumbnail" 
                     onerror="this.src='https://via.placeholder.com/300x400/667eea/ffffff?text=Video'">
                <div class="video-info">
                    <div class="video-title">${this.escapeHtml(video.title)}</div>
                    <div class="video-creator">${this.escapeHtml(video.creator || 'Unknown')}</div>
                    <div class="video-stats">
                        <span>👁️ ${this.formatNumber(video.views)}</span>
                        <span>❤️ ${this.formatNumber(video.likes)}</span>
                    </div>
                </div>
            </div>
        `).join('');

        gridDiv.querySelectorAll('.video-card').forEach(card => {
            card.addEventListener('click', () => {
                const url = card.dataset.url;
                if (url) window.open(url, '_blank', 'noopener');
            });
        });
    }

    cacheResults(platform, videos) {
        const cacheKey = `${platform}Videos`;
        const cacheData = {
            videos: videos,
            timestamp: Date.now()
        };
        localStorage.setItem(cacheKey, JSON.stringify(cacheData));
    }

    loadCachedResults() {
        ['tiktok', 'youtube'].forEach(platform => {
            const cacheKey = `${platform}Videos`;
            const cached = localStorage.getItem(cacheKey);
            
            if (cached) {
                const { videos, timestamp } = JSON.parse(cached);
                // Show cached results if less than 24 hours old
                if (Date.now() - timestamp < 24 * 60 * 60 * 1000) {
                    this.displayVideos(platform, videos);
                }
            }
        });
    }

    showStatus(message, type) {
        const statusDiv = document.getElementById('statusMessage');
        statusDiv.textContent = message;
        statusDiv.className = `status-message ${type}`;
        
        // Auto-hide after 5 seconds for success messages
        if (type === 'success') {
            setTimeout(() => {
                statusDiv.textContent = '';
                statusDiv.className = 'status-message';
            }, 5000);
        }
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    formatNumber(num) {
        if (num >= 1000000) {
            return (num / 1000000).toFixed(1) + 'M';
        } else if (num >= 1000) {
            return (num / 1000).toFixed(1) + 'K';
        }
        return num.toString();
    }

    // For values placed inside a double-quoted HTML attribute.
    escapeAttr(text) {
        return String(text == null ? '' : text)
            .replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
            .replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    // Only absolute http(s) URLs are used for links and images; anything else becomes ''.
    safeHttpUrl(value) {
        try {
            const u = new URL(String(value));
            return (u.protocol === 'http:' || u.protocol === 'https:') ? u.href : '';
        } catch (e) {
            return '';
        }
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Initialize the app when DOM is ready
let app;
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        app = new TrendVideoApp();
    });
} else {
    app = new TrendVideoApp();
}
