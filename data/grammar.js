// ========================================================
// DATA NGỮ PHÁP (MẪU TỐI THIỂU ĐỂ TEST KHUNG)
// Thay nội dung mảng `chapters` bằng data thật từ Google Drive:
// window.GRAMMAR_DATA = {
//   version: "1.0",
//   chapters: [
//     {
//       id: "unit-1",
//       title: "Tên chương / unit",
//       subtitle: "Mô tả ngắn (tùy chọn)",
//       level: "A1 / Cơ bản (tùy chọn)",
//       sections: [
//         { title: "Mục lý thuyết", formula: "S + V(s/es)", content: "Giải thích...", notes: ["Ghi chú 1"] }
//       ],
//       examples: [
//         { en: "English sentence.", vi: "Nghĩa tiếng Việt.", note: "Giải thích ngắn (tùy chọn)" }
//       ],
//       exercises: [
//         { type: "mcq", question: "...", options: ["A", "B", "C"], answer: 0, explanation: "..." },
//         { type: "fill", question: "She ___ (go) to school.", answer: "goes", explanation: "..." }
//       ]
//     }
//   ]
// };
// ========================================================

window.GRAMMAR_DATA = {
  version: 'sample-1.0',
  chapters: [
    {
      id: 'unit-1',
      title: 'Unit 1: Thì hiện tại đơn (Present Simple)',
      subtitle: 'Diễn tả thói quen, sự thật hiển nhiên và lịch trình cố định',
      level: 'A1 • Mẫu test',
      sections: [
        {
          title: '1. Cấu trúc khẳng định & phủ định',
          formula: 'S + V(s/es)  |  S + do/does + not + V',
          content: 'Với chủ ngữ ngôi thứ 3 số ít (he, she, it), thêm -s hoặc -es vào sau động từ thường.',
          notes: [
            'Dùng do với I / you / we / they; dùng does với he / she / it.',
            'Dấu hiệu thường gặp: always, usually, often, every day.'
          ]
        },
        {
          title: '2. Câu hỏi Yes / No',
          formula: 'Do / Does + S + V (nguyên mẫu)?',
          content: 'Đưa Do/Does lên đầu câu, động từ chính giữ nguyên mẫu không thêm -s/-es.'
        }
      ],
      examples: [
        { en: 'She works at a café near the station.', vi: 'Cô ấy làm việc ở một quán cà phê gần nhà ga.', note: 'Chủ ngữ ngôi 3 số ít → works.' },
        { en: 'Do you take the train every morning?', vi: 'Bạn có đi tàu điện mỗi sáng không?' }
      ],
      exercises: [
        {
          type: 'mcq',
          question: 'My brother ___ coffee every morning.',
          options: ['drink', 'drinks', 'drinking', 'drank'],
          answer: 1,
          explanation: 'Chủ ngữ "My brother" là ngôi 3 số ít và có "every morning" → dùng "drinks".'
        },
        {
          type: 'fill',
          question: 'She ___ (go) to English class on Tuesdays.',
          answer: ['goes'],
          explanation: 'Động từ tận cùng bằng -o với chủ ngữ "She" → thêm -es thành "goes".'
        }
      ]
    },
    {
      id: 'unit-2',
      title: 'Unit 2: Mạo từ a / an / the',
      subtitle: 'Phân biệt danh từ đếm được số ít chưa xác định và đã xác định',
      level: 'A1 • Mẫu test',
      sections: [
        {
          title: 'Cách dùng cơ bản',
          formula: 'a + phụ âm  |  an + nguyên âm  |  the + xác định',
          content: 'Dùng a/an khi nhắc đến một sự vật lần đầu; dùng the khi cả người nói và người nghe đều biết rõ sự vật đó.',
          notes: [
            'Xét theo âm đầu (không chỉ chữ cái): an hour, a university.'
          ]
        }
      ],
      examples: [
        { en: 'I bought an umbrella yesterday.', vi: 'Hôm qua tôi đã mua một chiếc ô.' },
        { en: 'The umbrella is near the front door.', vi: 'Chiếc ô đó đang ở gần cửa trước.', note: 'Đã nhắc ở câu trước → dùng the.' }
      ],
      exercises: [
        {
          type: 'mcq',
          question: 'He waited for ___ hour at the bus stop.',
          options: ['a', 'an', 'the', 'không dùng'],
          answer: 1,
          explanation: '"hour" có âm h câm, bắt đầu bằng nguyên âm /aʊ/ → dùng "an".'
        },
        {
          type: 'mcq',
          question: 'Please close ___ window behind you.',
          options: ['a', 'an', 'the', 'không dùng'],
          answer: 2,
          explanation: 'Cả hai đều biết rõ cửa sổ phía sau người nghe → dùng "the".'
        }
      ]
    }
  ]
};
