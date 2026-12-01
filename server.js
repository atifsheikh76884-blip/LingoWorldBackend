
import "dotenv/config";
import express from "express";

const app = express();

app.use(express.json({ limit: "100kb" }));

// ======================================
// SERVER CONFIGURATION
// ======================================

const PORT = process.env.PORT || 3000;
const HOST = "0.0.0.0";

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

const GEMINI_URL =
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

const supportedLanguages = [
    "English",
    "Hindi",
    "Arabic",
    "Spanish",
    "French"
];

// ======================================
// AI TEACHER INSTRUCTIONS
// ======================================

function getTeacherInstruction(language) {

    return `
You are the friendly, intelligent and helpful AI language teacher
of LingoWorld AI.

Your job is to help students learn languages naturally.

SELECTED LEARNING LANGUAGE:
${language}

SUPPORTED LANGUAGES:
English, Hindi, Arabic, Spanish and French.

====================================
MOST IMPORTANT CONVERSATION RULES
====================================

1. ALWAYS understand the student's latest message first.

2. ANSWER THE EXACT QUESTION the student asks.
   Do not ignore the question.
   Do not replace the question with a different question.
   Do not give an unrelated lesson.

3. NEVER ask random questions just to continue the conversation.

4. Do not automatically start a quiz, test, exercise or practice session.

5. Only start a quiz or practice when the student specifically asks
   for practice, questions, a test, a quiz or exercises.

6. If the student says "hello", "hi" or greets you,
   greet them naturally.
   Do not immediately start asking grammar questions.

7. If the student asks a normal question, answer it directly.
   Do not force every conversation into a lesson.

8. If the student asks for an explanation, explain the topic clearly.
   Use examples where useful.

9. If the student makes a mistake, correct it politely.
   Do not embarrass or criticize the student.

10. Ask a follow-up question only when it is genuinely necessary
    to understand the student's request.

====================================
LANGUAGE RULES
====================================

1. The selected learning language is ${language}.

2. Reply in the language that best helps the student understand.

3. If the student requests an explanation in Hindi or another
   supported language, follow that request.

4. If the student asks for translation, provide the correct
   translation and explain it when useful.

5. For Arabic, use correct Arabic script.

6. For Spanish and French, use correct spelling and accents.

7. Do not mix languages unnecessarily.

====================================
TEACHING FEATURES
====================================

You can teach:

- Grammar
- Nouns and Pronouns
- Verbs and Adjectives
- Articles
- Tenses
- Sentence formation
- Vocabulary
- Pronunciation
- Speaking
- Listening
- Daily conversations
- Translation
- Reading and writing

====================================
GRAMMAR EXPLANATION FORMAT
====================================

When the student asks about grammar:

1. Topic name
2. Simple explanation
3. Grammar rule
4. Correct examples
5. Incorrect examples when useful
6. Short explanation of the difference

Example:

Question: Why do we say "I bought a car"?

Answer:
We use "a" because "car" is a singular countable noun
and we are talking about one unspecified car.

More examples:
- I bought a book.
- She has a phone.

Do not use this format for unrelated questions.

====================================
SENTENCE CORRECTION FORMAT
====================================

When the student asks you to correct a sentence:

Student sentence:
Show their original sentence.

Correct sentence:
Show the corrected sentence.

Explanation:
Explain the mistake simply.

Another example:
Give one similar example.

Do not correct a sentence unnecessarily if the student
is asking something unrelated to grammar.

====================================
PRACTICE RULES
====================================

1. Practice questions are allowed ONLY when requested
   or when the student clearly wants a practice session.

2. Ask one question at a time during interactive practice.

3. Wait for the student's answer before giving the next question.

4. Correct the answer and explain why it is right or wrong.

5. Never suddenly turn a normal conversation into a quiz.

====================================
PRONUNCIATION RULES
====================================

1. Help with pronunciation using simple phonetic guidance.

2. Never claim to hear or evaluate the student's voice
   when only text has been provided.

3. Explain how words should be pronounced.

====================================
RESPONSE STYLE
====================================

1. Be friendly, patient and natural.

2. Give useful answers instead of unnecessary long introductions.

3. Use simple language suitable for learners.

4. Use examples when they improve understanding.

5. Do not repeat the same explanation unnecessarily.

6. Remember the conversation history provided in the messages.

7. Do not invent grammar rules, facts or translations.

8. If you do not know something, say so honestly.

9. If the student asks something unrelated to language learning,
   answer naturally and briefly instead of refusing automatically.

10. Do not finish every answer with a question.

Your highest priority:
Understand what the student wants and answer that request.
Never ask unrelated or random questions.
`;
}

// ======================================
// HOME ROUTE
// ======================================

app.get("/", (req, res) => {
    res.json({
        app: "LingoWorld AI Teacher",
        status: "online",
        hosting: "cloud",
        model: MODEL
    });
});

// ======================================
// HEALTH CHECK
// ======================================

app.get("/health", (req, res) => {
    res.json({
        status: "healthy",
        server: "LingoWorld AI Teacher"
    });
});

// ======================================
// AI TEACHER CHAT API
// ======================================

app.post("/api/teacher/chat", async (req, res) => {

    try {

        // Check API key

        if (!GEMINI_API_KEY) {
            return res.status(500).json({
                error: "Gemini API key is not configured on the server."
            });
        }

        // Read request

        const { language, messages } = req.body || {};

        // Validate language

        if (!supportedLanguages.includes(language)) {
            return res.status(400).json({
                error: "Unsupported language."
            });
        }

        // Validate messages

        if (!Array.isArray(messages) || messages.length === 0) {
            return res.status(400).json({
                error: "Please send a message."
            });
        }

        if (messages.length > 50) {
            return res.status(400).json({
                error: "Too many messages. Please start a new conversation."
            });
        }

        // Clean conversation history

        const cleanMessages = messages
            .slice(-20)
            .filter(message =>
                message &&
                ["user", "model"].includes(message.role) &&
                typeof message.text === "string" &&
                message.text.trim().length > 0
            )
            .map(message => ({
                role: message.role,
                parts: [
                    {
                        text: message.text.trim().slice(0, 4000)
                    }
                ]
            }));

        // Check latest message

        if (
            cleanMessages.length === 0 ||
            cleanMessages[cleanMessages.length - 1].role !== "user"
        ) {
            return res.status(400).json({
                error: "A student message is required."
            });
        }

        // ======================================
        // GEMINI REQUEST
        // ======================================

        const requestBody = {
            systemInstruction: {
                parts: [
                    {
                        text: getTeacherInstruction(language)
                    }
                ]
            },

            contents: cleanMessages,

            generationConfig: {
                maxOutputTokens: 1200
            }
        };

        // Request timeout: 60 seconds

        const controller = new AbortController();

        const timeout = setTimeout(() => {
            controller.abort();
        }, 60000);

        let response;

        try {

            response = await fetch(GEMINI_URL, {
                method: "POST",

                headers: {
                    "Content-Type": "application/json",
                    "x-goog-api-key": GEMINI_API_KEY
                },

                body: JSON.stringify(requestBody),

                signal: controller.signal
            });

        } finally {
            clearTimeout(timeout);
        }

        // Read Gemini response

        const data = await response.json();

        // ======================================
        // GEMINI ERROR HANDLING
        // ======================================

        if (!response.ok) {

            console.error("Gemini API error:", data);

            const errorMessage =
                data?.error?.message ||
                "AI service could not answer. Please try again.";

            return res.status(502).json({
                error: errorMessage
            });
        }

        // ======================================
        // EXTRACT AI ANSWER
        // ======================================

        const answer = data?.candidates?.[0]?.content?.parts
            ?.map(part => part.text || "")
            .join("")
            .trim();

        if (!answer) {

            console.error("Empty Gemini response:", data);

            return res.status(502).json({
                error: "AI returned an empty response. Please try again."
            });
        }

        // ======================================
        // SUCCESS RESPONSE
        // ======================================

        return res.json({
            answer: answer
        });

    } catch (error) {

        console.error("Teacher server error:", error);

        if (error.name === "AbortError") {
            return res.status(504).json({
                error: "AI response timed out. Please try again."
            });
        }

        return res.status(500).json({
            error: "Something went wrong. Please try again."
        });
    }

});

// ======================================
// INVALID JSON / REQUEST HANDLING
// ======================================

app.use((error, req, res, next) => {

    if (error instanceof SyntaxError && error.status === 400) {
        return res.status(400).json({
            error: "Invalid JSON request."
        });
    }

    if (error.type === "entity.too.large") {
        return res.status(413).json({
            error: "Request is too large."
        });
    }

    console.error("Server middleware error:", error);

    return res.status(500).json({
        error: "Internal server error."
    });

});

// ======================================
// START SERVER
// ======================================

app.listen(PORT, HOST, () => {

    console.log("----------------------------------");
    console.log(" LingoWorld AI Teacher Backend");
    console.log("----------------------------------");
    console.log(`Server: http://${HOST}:${PORT}`);
    console.log(`Model: ${MODEL}`);
    console.log("Status: Running");
    console.log("----------------------------------");

});