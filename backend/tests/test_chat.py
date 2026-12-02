def test_chat_returns_answer_shape(client):
    response = client.post("/api/chat", json={"question": "What is NCT?"})
    assert response.status_code == 200
    body = response.json()
    assert isinstance(body["answer"], str) and body["answer"]
    assert isinstance(body["citations"], list)


def test_chat_rejects_empty_question(client):
    response = client.post("/api/chat", json={"question": ""})
    assert response.status_code == 422


def test_feedback_accepted(client):
    response = client.post("/api/feedback", json={"question": "q", "answer": "a", "helpful": True})
    assert response.status_code == 202
