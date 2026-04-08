export const translations = {
  zh: {
    nav: {
      home: '首页',
      projects: '项目',
      skills: '能力',
      tools: '工具',
      contact: '联系',
    },
    hero: {
      greeting: '你好，我是',
      name: 'OPC',
      title: '独立开发者',
      subtitle: '专注小程序开发 · 个人自媒体',
      description: '将创意转化为产品，用代码实现价值',
      cta: '查看作品',
    },
    skills: {
      title: '核心能力',
      subtitle: '多年积累的技术栈与专业能力',
      items: [
        {
          name: '小程序开发',
          description: '微信、支付宝、抖音等多平台小程序开发',
          icon: 'smartphone',
        },
        {
          name: '前端开发',
          description: 'React、Vue、Next.js 等现代前端技术栈',
          icon: 'code',
        },
        {
          name: '全栈开发',
          description: '前后端一体化开发，快速交付完整产品',
          icon: 'layers',
        },
        {
          name: '产品思维',
          description: '从用户角度思考，打造易用好用的产品',
          icon: 'lightbulb',
        },
        {
          name: '自媒体运营',
          description: '内容创作、社群运营、品牌建设',
          icon: 'megaphone',
        },
        {
          name: 'UI/UX 设计',
          description: '注重用户体验，追求极简美学',
          icon: 'palette',
        },
      ],
    },
    projects: {
      title: '项目案例',
      subtitle: '精选作品，展示开发实力',
      viewProject: '查看项目',
      viewCode: '源代码',
      items: [
        {
          title: '小程序案例 1',
          description: '电商类小程序，支持商品展示、购物车、订单管理等功能',
          tags: ['微信小程序', '电商', '支付'],
          image: '/project-1.png',
          link: 'https://example.com',
        },
        {
          title: '小程序案例 2',
          description: '工具类小程序，提供便捷的日常工具服务',
          tags: ['支付宝小程序', '工具', '效率'],
          image: '/project-2.png',
          link: 'https://example.com',
        },
        {
          title: '个人网站',
          description: '个人品牌展示网站，展示项目作品与技术博客',
          tags: ['Next.js', 'React', 'TypeScript'],
          image: '/project-3.png',
          link: 'https://example.com',
        },
      ],
    },
    stats: {
      projects: '项目交付',
      clients: '合作客户',
      experience: '开发经验',
      articles: '技术文章',
    },
    contact: {
      title: '联系我',
      subtitle: '期待与您合作，共创价值',
      email: '邮箱',
      wechat: '微信',
      github: 'GitHub',
      blog: '技术博客',
      sendMessage: '发送消息',
    },
    footer: {
      copyright: '© 2025 OPC. All rights reserved.',
      madeWith: '用 ❤️ 打造',
    },
  },
  en: {
    nav: {
      home: 'Home',
      projects: 'Projects',
      skills: 'Skills',
      tools: 'Tools',
      contact: 'Contact',
    },
    hero: {
      greeting: "Hi, I'm",
      name: 'OPC',
      title: 'Independent Developer',
      subtitle: 'Mini Program Development · Personal Media',
      description: 'Transforming ideas into products, creating value through code',
      cta: 'View My Work',
    },
    skills: {
      title: 'Core Skills',
      subtitle: 'Years of accumulated tech stack and professional expertise',
      items: [
        {
          name: 'Mini Program Dev',
          description: 'WeChat, Alipay, Douyin multi-platform mini programs',
          icon: 'smartphone',
        },
        {
          name: 'Frontend Dev',
          description: 'React, Vue, Next.js modern frontend stack',
          icon: 'code',
        },
        {
          name: 'Full Stack',
          description: 'End-to-end development, rapid product delivery',
          icon: 'layers',
        },
        {
          name: 'Product Thinking',
          description: 'User-centric approach, building intuitive products',
          icon: 'lightbulb',
        },
        {
          name: 'Media Operation',
          description: 'Content creation, community building, brand development',
          icon: 'megaphone',
        },
        {
          name: 'UI/UX Design',
          description: 'User experience focused, minimalist aesthetics',
          icon: 'palette',
        },
      ],
    },
    projects: {
      title: 'Projects',
      subtitle: 'Selected works showcasing development capabilities',
      viewProject: 'View Project',
      viewCode: 'Source Code',
      items: [
        {
          title: 'Mini Program Case 1',
          description: 'E-commerce mini program with product display, cart, and order management',
          tags: ['WeChat', 'E-commerce', 'Payment'],
          image: '/project-1.png',
          link: 'https://example.com',
        },
        {
          title: 'Mini Program Case 2',
          description: 'Tool mini program providing convenient daily utilities',
          tags: ['Alipay', 'Tool', 'Productivity'],
          image: '/project-2.png',
          link: 'https://example.com',
        },
        {
          title: 'Personal Website',
          description: 'Personal brand showcase with portfolio and tech blog',
          tags: ['Next.js', 'React', 'TypeScript'],
          image: '/project-3.png',
          link: 'https://example.com',
        },
      ],
    },
    stats: {
      projects: 'Projects Delivered',
      clients: 'Happy Clients',
      experience: 'Years Experience',
      articles: 'Tech Articles',
    },
    contact: {
      title: 'Get In Touch',
      subtitle: 'Looking forward to collaborating with you',
      email: 'Email',
      wechat: 'WeChat',
      github: 'GitHub',
      blog: 'Tech Blog',
      sendMessage: 'Send Message',
    },
    footer: {
      copyright: '© 2025 OPC. All rights reserved.',
      madeWith: 'Made with ❤️',
    },
  },
};

export type Language = 'zh' | 'en';
export type TranslationType = typeof translations.zh;
