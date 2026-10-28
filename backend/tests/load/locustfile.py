import random
from locust import HttpUser, task, between


class SmartUMSStudentUser(HttpUser):
    wait_time = between(1, 3)
    token = None

    def on_start(self):
        # Authenticate as student
        resp = self.client.post("/api/v1/auth/login", json={
            "email": "student1@smartums.tj",
            "password": "Smart2026"
        })
        if resp.status_code == 200:
            self.token = resp.json().get("access_token")

    @task(3)
    def view_profile(self):
        if not self.token:
            return
        self.client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {self.token}"},
            name="/auth/me"
        )

    @task(2)
    def view_announcements(self):
        if not self.token:
            return
        self.client.get(
            "/api/v1/announcements",
            headers={"Authorization": f"Bearer {self.token}"},
            name="/announcements"
        )

    @task(1)
    def query_library_chat(self):
        if not self.token:
            return
        questions = [
            "Дарси оянда кай аст?",
            "Математика чист?",
            "Қоидаҳои имтиҳон чӣ гуна аст?",
        ]
        self.client.post(
            "/api/v1/library/chat",
            json={"question": random.choice(questions)},
            headers={"Authorization": f"Bearer {self.token}"},
            name="/library/chat"
        )


class SmartUMSTeacherUser(HttpUser):
    wait_time = between(2, 5)
    token = None

    def on_start(self):
        # Authenticate as teacher
        resp = self.client.post("/api/v1/auth/login", json={
            "email": "teacher1@smartums.tj",
            "password": "Smart2026"
        })
        if resp.status_code == 200:
            self.token = resp.json().get("access_token")

    @task(2)
    def view_classrooms(self):
        if not self.token:
            return
        self.client.get(
            "/api/v1/schedule/classrooms",
            headers={"Authorization": f"Bearer {self.token}"},
            name="/schedule/classrooms"
        )

    @task(1)
    def calculate_final(self):
        if not self.token:
            return
        self.client.post(
            "/api/v1/ratings/calculate-final",
            json={"rating_1": 85.0, "rating_2": 80.0, "exam_score": 90.0},
            headers={"Authorization": f"Bearer {self.token}"},
            name="/ratings/calculate-final"
        )
